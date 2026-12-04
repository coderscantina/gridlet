import type { GameId } from './registry'
import { useSettings } from './settings'

let ctx: AudioContext | null = null
let master: GainNode | null = null

declare global {
  interface Navigator {
    /** Safari only. */
    readonly audioSession?: { type: 'auto' | 'ambient' | 'playback' }
  }
}

/** Master bus with a short, quiet echo, so quick runs of notes blend instead of clicking. */
export function audio() {
  if (!ctx) {
    // Safari's default for Web Audio is "ambient", which the iPhone's silent mode mutes.
    if (navigator.audioSession) navigator.audioSession.type = 'playback'
    ctx = new AudioContext()
    master = ctx.createGain()
    master.gain.value = 0.55
    const echo = ctx.createDelay()
    echo.delayTime.value = 0.12
    const feedbackGain = ctx.createGain()
    feedbackGain.gain.value = 0.2
    const wet = ctx.createGain()
    wet.gain.value = 0.16
    master.connect(ctx.destination)
    master.connect(echo)
    echo.connect(feedbackGain).connect(echo)
    echo.connect(wet).connect(ctx.destination)
  }
  // Not only "suspended": iOS leaves the context "interrupted" after a call or an app switch.
  if (ctx.state !== 'running') void ctx.resume()
  return { ctx, out: master! }
}

/**
 * iOS only starts audio once a touch has ended, not on the pointerdown and pointermove that play
 * most notes, so every finished tap or key press gets the context running for the next ones.
 */
for (const type of ['touchend', 'click', 'keydown'])
  window.addEventListener(type, () => useSettings().value.sound && audio(), { capture: true, passive: true })

/** How a note sounds: overtones over the fundamental, each with its share of the note's length. */
interface Instrument {
  partials: readonly { ratio: number; level: number; length: number; type: OscillatorType }[]
  /** Seconds until a note is at its loudest. */
  attack: number
  /** Overtones above this are softened. */
  cutoff: number
}

const sine = (ratio: number, level: number, length: number) => ({ ratio, level, length, type: 'sine' as const })

/** Every game plays the same tunes on an instrument of its own, close to what its pieces are made of. */
const instruments: Record<GameId, Instrument> = {
  /** A mallet: a soft tone with a bright tap on top. */
  trail: { partials: [sine(1, 1, 1), sine(4, 0.22, 0.22)], attack: 0.004, cutoff: 5200 },
  /** A plucked rubber band, for jelly. */
  plots: {
    partials: [{ ratio: 1, level: 1.1, length: 0.8, type: 'triangle' }, sine(0.5, 0.35, 0.6), sine(2, 0.2, 0.3)],
    attack: 0.006,
    cutoff: 1700,
  },
  /** A harp string, for ribbons. */
  weave: {
    partials: [{ ratio: 1, level: 0.55, length: 1.5, type: 'sawtooth' }, sine(1, 0.5, 1.7), sine(2, 0.15, 0.8)],
    attack: 0.005,
    cutoff: 2100,
  },
  /** A small bell. Its overtones don't line up, as in metal. */
  fuse: { partials: [sine(1, 0.85, 1.4), sine(2.76, 0.28, 0.7), sine(5.4, 0.12, 0.3)], attack: 0.002, cutoff: 7000 },
  /** A wet finger on a glass. */
  glide: { partials: [sine(1, 1, 1.3), sine(2, 0.12, 1), sine(3, 0.06, 0.8)], attack: 0.022, cutoff: 3600 },
  /** A wooden flute. */
  perch: { partials: [{ ratio: 1, level: 1, length: 1.1, type: 'triangle' }, sine(2, 0.18, 0.9)], attack: 0.03, cutoff: 2600 },
  /** A xylophone: short and dry. */
  pack: { partials: [sine(1, 1.15, 0.6), sine(3, 0.3, 0.2), sine(6, 0.12, 0.08)], attack: 0.001, cutoff: 6500 },
  /** A thumb piano: a round tone with a short metallic tick. */
  dusk: { partials: [sine(1, 1.1, 1.2), sine(2, 0.1, 0.6), sine(6.27, 0.09, 0.1)], attack: 0.003, cutoff: 4400 },
  /** A melodica: a reed that sounds when air is blown over it. */
  float: {
    partials: [{ ratio: 1, level: 0.42, length: 1, type: 'square' }, sine(1, 0.5, 1.1), sine(2, 0.2, 0.8)],
    attack: 0.018,
    cutoff: 2300,
  },
}

const SQUARE: Instrument = { partials: [{ ratio: 1, level: 1, length: 1, type: 'square' }], attack: 0.004, cutoff: 900 }

let current: Instrument = instruments.trail

/** All notes from now on play on this game's instrument. */
export const tuneTo = (game: GameId) => void (current = instruments[game])

/** Swells up behind everything else. */
const PAD: Instrument = { partials: [sine(1, 1, 1), sine(2, 0.1, 1)], attack: 0.9, cutoff: 1200 }

export interface Note {
  freq: number
  /** Slides to this frequency over the note. */
  to?: number
  /** Seconds from now. */
  at?: number
  duration?: number
  gain?: number
  /** The game's instrument unless given. Mallet is for sounds that are the same in every game, square for errors, noise hisses up to `freq`. */
  voice?: GameId | 'mallet' | 'pad' | 'square' | 'noise'
}

let hiss: AudioBuffer | null = null
function noise(ctx: AudioContext) {
  if (!hiss) {
    hiss = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate)
    const samples = hiss.getChannelData(0)
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1
  }
  const source = ctx.createBufferSource()
  source.buffer = hiss
  source.loop = true
  return source
}

const voices = { ...instruments, mallet: instruments.trail, pad: PAD, square: SQUARE }

export function play(notes: Note[], to?: AudioNode) {
  if (!useSettings().value.sound) return
  const { ctx, out } = audio()
  // Notes queued on a blocked context would all sound at once when it starts.
  if (ctx.state !== 'running' && !navigator.userActivation.isActive) return
  const now = ctx.currentTime
  for (const { freq, to: end, at = 0, duration = 0.22, gain = 0.14, voice } of notes) {
    const start = now + at
    const tone = ctx.createBiquadFilter()
    tone.type = 'lowpass'
    tone.connect(to ?? out)
    const sound = (source: OscillatorNode | AudioBufferSourceNode, level: number, attack: number, length: number) => {
      const env = ctx.createGain()
      env.gain.setValueAtTime(0, start)
      env.gain.linearRampToValueAtTime(gain * level, start + attack)
      env.gain.exponentialRampToValueAtTime(0.0001, start + attack + length)
      source.connect(env).connect(tone)
      source.start(start)
      source.stop(start + attack + length + 0.02)
    }
    if (voice === 'noise') {
      tone.frequency.setValueAtTime(freq, start)
      if (end) tone.frequency.exponentialRampToValueAtTime(end, start + duration)
      sound(noise(ctx), 1, 0.004, duration)
      continue
    }
    const { partials, attack, cutoff } = voice ? voices[voice] : current
    tone.frequency.value = cutoff
    for (const { ratio, level, length, type } of partials) {
      const osc = ctx.createOscillator()
      osc.type = type
      osc.frequency.setValueAtTime(freq * ratio, start)
      if (end) osc.frequency.exponentialRampToValueAtTime(end * ratio, start + duration * length)
      sound(osc, level, attack, duration * length)
    }
  }
}

const PENTATONIC = [0, 2, 4, 7, 9]

/** Major pentatonic, climbing with every step and wrapping after three octaves. */
export function scale(step: number) {
  const i = ((step % 15) + 15) % 15
  const semis = PENTATONIC[i % 5]! + 12 * Math.floor(i / 5)
  return 261.63 * 2 ** (semis / 12)
}
