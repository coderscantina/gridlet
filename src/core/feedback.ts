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
  /** Slides to this frequency over the note. */
  to?: number
  /** Seconds from now. */
  at?: number
  duration?: number
  gain?: number
  /** Mallet adds a bright, fast-decaying overtone to a soft sine; square is for errors; noise hisses up to `freq`. */
  voice?: 'mallet' | 'square' | 'noise'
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

function play(notes: Note[]) {
  if (!useSettings().value.sound) return
  const { ctx, out } = audio()
  // Notes queued on a blocked context would all sound at once when it starts.
  if (ctx.state !== 'running' && !navigator.userActivation.isActive) return
  const now = ctx.currentTime
  for (const { freq, to, at = 0, duration = 0.22, gain = 0.14, voice = 'mallet' } of notes) {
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
    tone.frequency.value = voice === 'mallet' ? 5200 : voice === 'noise' ? freq : 900
    if (voice === 'noise' && to) tone.frequency.setValueAtTime(freq, start).exponentialRampToValueAtTime(to, start + duration)
    tone.connect(out)
    for (const p of partials) {
      const osc = voice === 'noise' ? noise(ctx) : ctx.createOscillator()
      const env = ctx.createGain()
      if (osc instanceof OscillatorNode) {
        osc.type = p.type
        osc.frequency.setValueAtTime(freq * p.ratio, start)
        if (to) osc.frequency.exponentialRampToValueAtTime(to * p.ratio, start + p.decay)
      }
      env.gain.setValueAtTime(0, start)
      env.gain.linearRampToValueAtTime(gain * p.level, start + 0.004)
      env.gain.exponentialRampToValueAtTime(0.0001, start + p.decay)
      osc.connect(env).connect(tone)
      osc.start(start)
      osc.stop(start + p.decay + 0.02)
    }
  }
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
  place(i: number, at = 0) {
    const base = scale(i + 4)
    play([
      { freq: base / 2, at, duration: 0.18, gain: 0.12 },
      { freq: base, at: at + 0.03, duration: 0.28, gain: 0.1 },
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
  /** Something slides until it is stopped. It gets to its cells at `arrivals`, in seconds: a chime per thing picked up, given by its cell, and a wet thud at the end. */
  slide(arrivals: number[], pickups: number[], from: number) {
    const end = Math.max(0, arrivals.at(-1)!)
    const force = Math.min(1, arrivals.length / 6)
    play([
      { freq: 240, to: 420 + force * 260, duration: end + 0.06, gain: 0.035 },
      { freq: 170, to: 70, at: end, duration: 0.13 + force * 0.05, gain: 0.16 + force * 0.08 },
      { freq: 900, to: 220, at: end, duration: 0.08, gain: 0.03 + force * 0.04, voice: 'noise' },
      ...pickups.flatMap((cell, k) => {
        const freq = scale(from + k + 5)
        const at = Math.max(0, arrivals[cell]!)
        return [
          { freq, at, duration: 0.3, gain: 0.12 },
          { freq: freq * 1.5, at: at + 0.05, duration: 0.36, gain: 0.08 },
        ]
      }),
    ])
    haptic(pickups.length ? buzz.checkpoint : [10, Math.round(end * 1000), 22])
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
  /** Ink leaves the gauge. No vibration, it always comes with a sound that has one. */
  drip(count: number) {
    play(
      Array.from({ length: Math.min(count, 5) }, (_, k) => ({
        freq: 620 - k * 60,
        to: 240 - k * 20,
        at: 0.2 + k * 0.08,
        duration: 0.13,
        gain: 0.07,
      })),
    )
  },
  /** Two things ran into each other, harder with every step. Played under the note that goes with it. */
  crash(force: number, at = 0) {
    play([
      { freq: 150, to: 48, at, duration: 0.16 + force * 0.1, gain: 0.14 + force * 0.12 },
      { freq: 2600, to: 300, at, duration: 0.07 + force * 0.08, gain: 0.05 + force * 0.05, voice: 'noise' },
    ])
  },
  /** Plays under `win`, which brings the vibration. */
  boom() {
    play([
      { freq: 130, to: 28, duration: 0.9, gain: 0.5 },
      { freq: 5200, to: 90, duration: 0.8, gain: 0.3, voice: 'noise' },
    ])
  },
  /** Something is squeezed out of something else, higher every time. No vibration, they come too fast. */
  plop(i: number) {
    const freq = 190 * 1.045 ** i
    play([{ freq, to: freq * 2.4, duration: 0.09, gain: 0.13 }])
  },
  /** A wooden piece falls on something. */
  clack(force: number) {
    play([{ freq: 520 + Math.random() * 500, to: 240, duration: 0.05, gain: 0.02 + force * 0.07 }])
  },
  /** Two quick peeps, every bird at its own pitch. */
  chirp(i: number, at = 0) {
    const freq = scale(i) * 4
    play([
      { freq: freq * 0.8, to: freq * 1.15, at, duration: 0.07, gain: 0.05 },
      { freq, to: freq * 1.35, at: at + 0.08, duration: 0.1, gain: 0.06 },
    ])
  },
  /** An annoyed bird. Played with `bump`, which brings the vibration. */
  squawk(at = 0) {
    play([0, 0.1].map((gap) => ({ freq: 980, to: 520, at: at + gap, duration: 0.09, gain: 0.06, voice: 'square' as const })))
  },
  /** Wings, for `seconds`. */
  flutter(seconds: number) {
    const beats = Math.round(seconds / 0.075)
    play(
      Array.from({ length: beats }, (_, k) => ({
        freq: 1500,
        to: 400,
        at: k * 0.075,
        duration: 0.06,
        gain: 0.045,
        voice: 'noise' as const,
      })),
    )
  },
  win() {
    const chord = [523.25, 659.25, 783.99, 1046.5, 1318.5, 1568]
    play(chord.map((freq, i) => ({ freq, at: i * 0.06, duration: 1.1, gain: 0.1 })))
    haptic(buzz.kaboom)
  },
}
