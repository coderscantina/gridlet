import { haptic, type Pattern } from './haptics'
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
function audio() {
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

interface Note {
  freq: number
  /** Seconds from now. */
  at?: number
  duration?: number
  gain?: number
  /** Mallet adds a bright, fast-decaying overtone to a soft sine; square is for errors. */
  voice?: 'mallet' | 'square'
}

/** The audio graph, or null while sound is off or iOS still blocks it. */
function unmuted() {
  if (!useSettings().value.sound) return null
  const graph = audio()
  // Notes queued on a blocked context would all sound at once when it starts.
  return graph.ctx.state === 'running' || navigator.userActivation.isActive ? graph : null
}

function play(notes: Note[]) {
  const graph = unmuted()
  if (!graph) return
  const { ctx, out } = graph
  const now = ctx.currentTime
  for (const { freq, at = 0, duration = 0.22, gain = 0.14, voice = 'mallet' } of notes) {
    const start = now + at
    const partials =
      voice === 'mallet'
        ? [
            { ratio: 1, level: 1, decay: duration, type: 'sine' as const },
            { ratio: 4, level: 0.22, decay: 0.05, type: 'sine' as const },
          ]
        : [{ ratio: 1, level: 1, decay: duration, type: 'square' as const }]
    const tone = ctx.createBiquadFilter()
    tone.type = 'lowpass'
    tone.frequency.value = voice === 'mallet' ? 5200 : 900
    tone.connect(out)
    for (const p of partials) {
      const osc = ctx.createOscillator()
      const env = ctx.createGain()
      osc.type = p.type
      osc.frequency.value = freq * p.ratio
      env.gain.setValueAtTime(0, start)
      env.gain.linearRampToValueAtTime(gain * p.level, start + 0.004)
      env.gain.exponentialRampToValueAtTime(0.0001, start + p.decay)
      osc.connect(env).connect(tone)
      osc.start(start)
      osc.stop(start + p.decay + 0.02)
    }
  }
}

/**
 * An explosion in three layers: a bright crack that marks the hit, a low punch that falls from
 * 320 to 42 Hz, and a roar of noise that starts open and darkens as it fades.
 * Phone speakers can't play the lowest part, so the punch is overdriven. That adds overtones they can play.
 */
function boom() {
  const graph = unmuted()
  if (!graph) return
  const { ctx, out } = graph
  const now = ctx.currentTime

  const punch = ctx.createOscillator()
  punch.frequency.setValueAtTime(320, now)
  punch.frequency.exponentialRampToValueAtTime(85, now + 0.09)
  punch.frequency.exponentialRampToValueAtTime(42, now + 0.6)
  const drive = ctx.createWaveShaper()
  drive.curve = Float32Array.from({ length: 257 }, (_, i) => Math.tanh((i / 128 - 1) * 6))
  const punchEnv = ctx.createGain()
  punchEnv.gain.setValueAtTime(0, now)
  punchEnv.gain.linearRampToValueAtTime(0.7, now + 0.003)
  punchEnv.gain.exponentialRampToValueAtTime(0.0001, now + 1)
  punch.connect(drive).connect(punchEnv).connect(out)
  punch.start(now)
  punch.stop(now + 1.05)

  const noise = ctx.createBuffer(1, ctx.sampleRate * 1.2, ctx.sampleRate)
  const samples = noise.getChannelData(0)
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1

  const burst = (type: BiquadFilterType, from: number, to: number, gain: number, decay: number) => {
    const source = ctx.createBufferSource()
    source.buffer = noise
    const filter = ctx.createBiquadFilter()
    filter.type = type
    filter.frequency.setValueAtTime(from, now)
    filter.frequency.exponentialRampToValueAtTime(to, now + decay)
    const env = ctx.createGain()
    env.gain.setValueAtTime(gain, now)
    env.gain.exponentialRampToValueAtTime(0.0001, now + decay)
    source.connect(filter).connect(env).connect(out)
    source.start(now)
    source.stop(now + decay)
  }
  burst('highpass', 2500, 1200, 0.6, 0.09)
  burst('lowpass', 9000, 250, 0.6, 1.1)
}

/** Time a solved board lights up before the chord, the confetti and the kaboom land. */
export const WAVE_MS = 750

/** One buzz per sound, scaled to how much the moment matters: a tap per step, a kaboom for a win. */
const buzz = {
  step: [14],
  back: [8],
  place: [30],
  bump: [22],
  breakThrough: [20, 30, 50],
  checkpoint: [24, 40, 36],
  error: [45, 55, 45],
  hint: [18, 60, 18],
  /** Pulses grow and close up over `WAVE_MS`, then 60 ms of silence so the kaboom hits harder. */
  buildUp: [10, 90, 14, 75, 20, 60, 28, 48, 36, 36, 46, 24, 60, 14, 129],
  /** One long blast, then aftershocks that fade out. */
  kaboom: [260, 30, 110, 40, 70, 55, 45, 70, 28, 90, 16],
} satisfies Record<string, Pattern>

const PENTATONIC = [0, 2, 4, 7, 9]

/** Major pentatonic, climbing with every step and wrapping after three octaves. */
function scale(step: number) {
  const i = ((step % 15) + 15) % 15
  const semis = PENTATONIC[i % 5]! + 12 * Math.floor(i / 5)
  return 261.63 * 2 ** (semis / 12)
}

/** A rising run of `count` notes, thinned out to 24. Returns the seconds between notes. */
function playRun(count: number, interval: number, from = 0) {
  const notes = Math.min(count, 24)
  const spacing = (count * interval) / notes
  play(Array.from({ length: notes }, (_, k) => ({ freq: scale(from + k), at: k * spacing, duration: 0.24, gain: 0.08 })))
  return { notes, spacing }
}

export const feedback = {
  /** One step of a line or trace; `at` delays it so routed moves sound like a run. */
  step(i: number, at = 0) {
    play([{ freq: scale(i), at, duration: 0.16, gain: 0.09 }])
    if (!at) haptic(buzz.step)
  },
  back() {
    play([{ freq: 196, duration: 0.07, gain: 0.05 }])
    haptic(buzz.back)
  },
  checkpoint(i: number, at = 0) {
    const base = scale(i + 5)
    play([
      { freq: base, at, duration: 0.3, gain: 0.13 },
      { freq: base * 1.5, at: at + 0.05, duration: 0.36, gain: 0.1 },
      { freq: base * 2, at: at + 0.1, duration: 0.42, gain: 0.06 },
    ])
    haptic(buzz.checkpoint)
  },
  place(i: number) {
    const base = scale(i + 4)
    play([
      { freq: base / 2, duration: 0.18, gain: 0.12 },
      { freq: base, at: 0.03, duration: 0.28, gain: 0.1 },
    ])
    haptic(buzz.place)
  },
  /** The finger runs into something that won't give way. Softer than `error`, since nothing went wrong. */
  bump() {
    play([{ freq: 110, duration: 0.11, gain: 0.2 }])
    haptic(buzz.bump)
  },
  /** Pushing on against a `bump` got through. */
  breakThrough() {
    play([
      { freq: 110, duration: 0.14, gain: 0.2 },
      { freq: 165, at: 0.05, duration: 0.2, gain: 0.16 },
    ])
    haptic(buzz.breakThrough)
  },
  /** A rising run with a tap per note, used when a word lands. */
  sweep(count: number, interval: number, from: number) {
    const { notes, spacing } = playRun(count, interval, from)
    const ms = Math.round(spacing * 1000)
    haptic(Array.from({ length: Math.min(notes, 12) * 2 - 1 }, (_, k) => (k % 2 ? Math.max(ms - 14, 20) : 14)))
  },
  /** The board lights up: a rising run over a vibration that builds up to `win`. */
  solved(count: number, interval: number) {
    playRun(count, interval)
    haptic(buzz.buildUp)
  },
  error() {
    play([
      { freq: 130, duration: 0.14, voice: 'square', gain: 0.045 },
      { freq: 98, at: 0.07, duration: 0.18, voice: 'square', gain: 0.045 },
    ])
    haptic(buzz.error)
  },
  hint() {
    play([
      { freq: 784, duration: 0.3, gain: 0.07 },
      { freq: 1175, at: 0.09, duration: 0.45, gain: 0.05 },
    ])
    haptic(buzz.hint)
  },
  /** A bright chord over a deep boom. */
  win() {
    boom()
    const chord = [523.25, 659.25, 783.99, 1046.5, 1318.5, 1568]
    play(chord.map((freq, i) => ({ freq, at: i * 0.06, duration: 1.1, gain: 0.1 })))
    haptic(buzz.kaboom)
  },
}
