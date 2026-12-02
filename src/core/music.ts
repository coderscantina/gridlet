import { audio, play, scale, type Note } from './audio'

/** Length of one step in seconds, two to a beat. Slow enough to think to. */
const STEP = 0.44
const STEPS = 8
/** How far ahead notes are handed to the audio clock, which keeps time better than a timer. */
const AHEAD = 0.6
const FADE = 1.2

/** Chords as frequencies of C, A minor, F and G, all of which go with the notes the boards play. */
const chords = [
  [130.81, 196, 329.63],
  [110, 164.81, 261.63],
  [87.31, 174.61, 261.63],
  [98, 146.83, 293.66],
]
const figures = [
  [5, 7, 8, 10, 8, 7, 5, 7],
  [4, 5, 7, 9, 7, 5, 4, 5],
  [5, 8, 9, 10, 9, 8, 5, 8],
  [6, 8, 9, 11, 9, 8, 6, 8],
]

/** One step of the music. The fuller the board, the more parts play along. */
function notesAt(step: number, fraction: number): Note[] {
  const bar = Math.floor(step / STEPS) % chords.length
  const beat = step % STEPS
  const [bass, ...upper] = chords[bar]!
  return [
    ...(beat === 0 ? upper.map((freq) => ({ freq, duration: STEP * STEPS, gain: 0.035, voice: 'pad' as const })) : []),
    ...(fraction >= 0.2 && beat % 4 === 0 ? [{ freq: bass!, duration: STEP * 3, gain: 0.09, voice: 'mallet' as const }] : []),
    ...(fraction >= 0.4 && (beat % 2 === 0 || fraction >= 0.6) ? [{ freq: scale(figures[bar]![beat]!), duration: 0.5, gain: 0.022 }] : []),
    ...(fraction >= 0.8 && beat % 4 === 2 ? [{ freq: scale(figures[bar]![beat]!) * 2, duration: 0.9, gain: 0.016 }] : []),
  ]
}

/** Plays until the returned function fades it out. `fraction` is how full the board is, 0 to 1. */
export function startMusic(fraction: () => number) {
  const { ctx, out } = audio()
  const bus = ctx.createGain()
  bus.gain.setValueAtTime(0, ctx.currentTime)
  bus.gain.linearRampToValueAtTime(1, ctx.currentTime + FADE)
  bus.connect(out)
  let step = 0
  let next = ctx.currentTime + 0.1
  const timer = setInterval(() => {
    // The browser holds audio back until the first touch, and the clock stands still with it.
    if (ctx.state !== 'running') return
    for (; next < ctx.currentTime + AHEAD; next += STEP) {
      const at = Math.max(0, next - ctx.currentTime)
      play(
        notesAt(step++, fraction()).map((note) => ({ ...note, at })),
        bus,
      )
    }
  }, 200)
  return () => {
    clearInterval(timer)
    bus.gain.cancelScheduledValues(ctx.currentTime)
    bus.gain.setValueAtTime(bus.gain.value, ctx.currentTime)
    bus.gain.linearRampToValueAtTime(0, ctx.currentTime + FADE / 2)
    setTimeout(() => bus.disconnect(), FADE * 1000)
  }
}
