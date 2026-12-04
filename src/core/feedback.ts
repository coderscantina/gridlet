import { play, scale, type Note } from './audio'
import { haptic, type Pattern } from './haptics'
import type { GameId } from './registry'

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
  erupt: [180, 25, 120, 25, 80],
  huff: [26, 50, 12],
} satisfies Record<string, Pattern>

/** From the first part of the finale to its chord. */
export const FINALE_MS = 1400

/** Five notes that belong to Gridlet: three steps up, one back, and home on top. */
const melody = ({ at = 0, ...note }: Partial<Note> = {}): Note[] =>
  [
    [3, 0],
    [5, 0.13],
    [7, 0.26],
    [6, 0.45],
    [10, 0.62],
  ].map(([step, after]) => ({ freq: scale(step!), at: at + after!, duration: after === 0.62 ? 1.2 : 0.45, gain: 0.12, ...note }))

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
    play([{ freq: 196, duration: 0.07, gain: 0.05, voice: 'mallet' }])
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
    play([{ freq: 110, duration: 0.11, gain: 0.2, voice: 'mallet' }])
    haptic(buzz.bump)
  },
  /** Pushing on against a `bump` got through. */
  breakThrough() {
    play([
      { freq: 110, duration: 0.14, gain: 0.2, voice: 'mallet' },
      { freq: 165, at: 0.05, duration: 0.2, gain: 0.16, voice: 'mallet' },
    ])
    haptic(buzz.breakThrough)
  },
  /** Something slides until it is stopped. It gets to its cells at `arrivals`, in seconds: a chime per thing picked up, given by its cell, and a wet thud at the end. */
  slide(arrivals: number[], pickups: number[], from: number) {
    const end = Math.max(0, arrivals.at(-1)!)
    const force = Math.min(1, arrivals.length / 6)
    play([
      { freq: 240, to: 420 + force * 260, duration: end + 0.06, gain: 0.035, voice: 'mallet' },
      { freq: 170, to: 70, at: end, duration: 0.13 + force * 0.05, gain: 0.16 + force * 0.08, voice: 'mallet' },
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
        voice: 'mallet' as const,
      })),
    )
  },
  /** Two things ran into each other, harder with every step. Played under the note that goes with it. */
  crash(force: number, at = 0) {
    play([
      { freq: 150, to: 48, at, duration: 0.16 + force * 0.1, gain: 0.14 + force * 0.12, voice: 'mallet' },
      { freq: 2600, to: 300, at, duration: 0.07 + force * 0.08, gain: 0.05 + force * 0.05, voice: 'noise' },
    ])
  },
  /** Plays under `win`, which brings the vibration. */
  boom() {
    play([
      { freq: 130, to: 28, duration: 0.9, gain: 0.5, voice: 'mallet' },
      { freq: 5200, to: 90, duration: 0.8, gain: 0.3, voice: 'noise' },
    ])
  },
  /** Something is squeezed out of something else, higher every time. No vibration, they come too fast. */
  plop(i: number) {
    const freq = 190 * 1.045 ** i
    play([{ freq, to: freq * 2.4, duration: 0.09, gain: 0.13, voice: 'mallet' }])
  },
  /** A balloon gets this many breaths of air, each higher than the last. Played under the note that goes with it. */
  inflate(breaths: number) {
    play(
      Array.from({ length: breaths }, (_, k) => ({
        freq: 900 + k * 420,
        to: 2200 + k * 420,
        at: k * 0.055,
        duration: 0.075,
        gain: 0.05,
        voice: 'noise' as const,
      })),
    )
  },
  /** Air rushes out of a balloon. */
  deflate() {
    play([
      { freq: 3600, to: 500, duration: 0.42, gain: 0.07, voice: 'noise' },
      { freq: 210, to: 95, duration: 0.34, gain: 0.03, voice: 'square' },
    ])
    haptic(buzz.back)
  },
  /** A wooden piece falls on something. */
  clack(force: number) {
    play([{ freq: 520 + Math.random() * 500, to: 240, duration: 0.05, gain: 0.02 + force * 0.07, voice: 'mallet' }])
  },
  /** Two quick peeps, every bird at its own pitch. */
  chirp(i: number, at = 0) {
    const freq = scale(i) * 4
    play([
      { freq: freq * 0.8, to: freq * 1.15, at, duration: 0.07, gain: 0.05, voice: 'mallet' },
      { freq, to: freq * 1.35, at: at + 0.08, duration: 0.1, gain: 0.06, voice: 'mallet' },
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
  /** One beat of a flame that is getting angry, stronger with `force` from 0 to 1. */
  growl(force: number) {
    play([
      { freq: 62 + force * 30, to: 44, duration: 0.16, gain: 0.08 + force * 0.2, voice: 'mallet' },
      { freq: 300 + force * 1100, to: 160, duration: 0.2, gain: 0.03 + force * 0.09, voice: 'noise' },
    ])
    haptic([Math.round(8 + force * 48)])
  },
  /** The flame loses its temper. */
  erupt() {
    play([
      { freq: 120, to: 30, duration: 0.7, gain: 0.45, voice: 'mallet' },
      { freq: 4200, to: 140, duration: 0.9, gain: 0.26, voice: 'noise' },
    ])
    haptic(buzz.erupt)
  },
  /** One beat of a flame that burns blue. They come so fast that they feel like one long buzz. */
  blaze() {
    play([
      { freq: 98, to: 92, duration: 0.12, gain: 0.12, voice: 'mallet' },
      { freq: 3400, to: 1800, duration: 0.14, gain: 0.05, voice: 'noise' },
    ])
    haptic([75])
  },
  /** An angry flame is let go. Also ends whatever still vibrates. */
  huff() {
    play([
      { freq: 900, to: 110, duration: 0.5, gain: 0.16, voice: 'noise' },
      { freq: 150, to: 60, duration: 0.3, gain: 0.12, voice: 'mallet' },
    ])
    haptic(buzz.huff)
  },
  win() {
    const chord = [523.25, 659.25, 783.99, 1046.5, 1318.5, 1568]
    play([...chord.map((freq, i) => ({ freq, at: i * 0.06, duration: 1.1, gain: 0.1 })), ...melody({ at: 0.7, gain: 0.07 })])
    haptic(buzz.kaboom)
  },
  /** Gridlet's own melody, on the instrument of the game. */
  melody: () => play(melody()),
  /** The day is complete: every game plays its part of the melody in turn, then all of them land on one chord. */
  finale(games: GameId[]) {
    const turn = FINALE_MS / 1000 / games.length
    const parts = games.flatMap((voice, i) =>
      [0, 1, 2].map((k) => ({ freq: scale(i + k * 2), at: (i + k / 3) * turn, duration: 0.5, gain: 0.1, voice })),
    )
    const chord = [0, 2, 5, 7, 8, 10, 12].map((step, i) => ({
      freq: scale(step),
      at: FINALE_MS / 1000,
      duration: 1.8,
      gain: 0.1,
      voice: games[i % games.length]!,
    }))
    play([...parts, ...chord, ...melody({ at: FINALE_MS / 1000 + 0.5, gain: 0.1, voice: 'fuse' })])
    setTimeout(() => haptic(buzz.buildUp), FINALE_MS - WAVE_MS)
    setTimeout(() => haptic(buzz.kaboom), FINALE_MS)
  },
}
