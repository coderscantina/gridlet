/**
 * How a run went, as ten steps from the empty to the full board: `.` for clean, `d` where ink was spent on
 * a correction, `h` where a hint helped. It shows nothing of the puzzle, so it can be shared.
 */
const STEPS = 10
export const CLEAN_TRACK = '.'.repeat(STEPS)

export type Mark = '.' | 'd' | 'h'

export const isTrack = (value: unknown): value is string => typeof value === 'string' && /^[.dh]{10}$/.test(value)

/** Marks the step the board is at. A hint stands out more than a correction. */
export function mark(track: string, fraction: number, what: 'd' | 'h'): string {
  const at = Math.min(STEPS - 1, Math.max(0, Math.floor(fraction * STEPS)))
  return track[at] === 'h' ? track : track.slice(0, at) + what + track.slice(at + 1)
}
