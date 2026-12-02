import { useSettings } from './settings'

let ctx: AudioContext | null = null
let master: GainNode | null = null

/** Master bus with a short, quiet echo, so quick runs of notes blend instead of clicking. */
function audio() {
  if (!ctx) {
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
  if (ctx.state === 'suspended') void ctx.resume()
  return { ctx, out: master! }
}

interface Note {
  freq: number
  /** Seconds from now. */
  at?: number
  duration?: number
  gain?: number
  /** Mallet adds a bright, fast-decaying overtone to a soft sine; square is for errors. */
  voice?: 'mallet' | 'square'
}

function play(notes: Note[]) {
  if (!useSettings().value.sound) return
  const { ctx, out } = audio()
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

function buzz(pattern: number | number[]) {
  if (useSettings().value.haptics && 'vibrate' in navigator) navigator.vibrate(pattern)
}

const PENTATONIC = [0, 2, 4, 7, 9]

/** Major pentatonic, climbing with every step and wrapping after three octaves. */
function scale(step: number) {
  const i = ((step % 15) + 15) % 15
  const semis = PENTATONIC[i % 5]! + 12 * Math.floor(i / 5)
  return 261.63 * 2 ** (semis / 12)
}

export const feedback = {
  /** One step of a line or trace; `at` delays it so routed moves sound like a run. */
  step(i: number, at = 0) {
    play([{ freq: scale(i), at, duration: 0.16, gain: 0.09 }])
    if (!at) buzz(3)
  },
  back() {
    play([{ freq: 196, duration: 0.07, gain: 0.05 }])
  },
  checkpoint(i: number, at = 0) {
    const base = scale(i + 5)
    play([
      { freq: base, at, duration: 0.3, gain: 0.13 },
      { freq: base * 1.5, at: at + 0.05, duration: 0.36, gain: 0.1 },
      { freq: base * 2, at: at + 0.1, duration: 0.42, gain: 0.06 },
    ])
    buzz([8, 30, 14])
  },
  place(i: number) {
    const base = scale(i + 4)
    play([
      { freq: base / 2, duration: 0.18, gain: 0.12 },
      { freq: base, at: 0.03, duration: 0.28, gain: 0.1 },
    ])
    buzz(10)
  },
  /** A rising run, one note per item, used when a word lands or a board lights up. */
  sweep(count: number, interval = 0.045, from = 0) {
    const notes = Math.min(count, 24)
    const spacing = (count * interval) / notes
    play(Array.from({ length: notes }, (_, k) => ({ freq: scale(from + k), at: k * spacing, duration: 0.24, gain: 0.08 })))
    buzz(Array.from({ length: Math.min(notes, 6) }, () => 6))
  },
  error() {
    play([
      { freq: 130, duration: 0.14, voice: 'square', gain: 0.045 },
      { freq: 98, at: 0.07, duration: 0.18, voice: 'square', gain: 0.045 },
    ])
    buzz([12, 40, 12])
  },
  hint() {
    play([
      { freq: 784, duration: 0.3, gain: 0.07 },
      { freq: 1175, at: 0.09, duration: 0.45, gain: 0.05 },
    ])
  },
  win() {
    const chord = [523.25, 659.25, 783.99, 1046.5, 1318.5, 1568]
    play(chord.map((freq, i) => ({ freq, at: i * 0.06, duration: 1.1, gain: 0.1 })))
    buzz([20, 50, 20, 50, 60])
  },
}
