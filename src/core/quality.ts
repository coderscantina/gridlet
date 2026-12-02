import type { Difficulty } from './types'

/** Dailies are picked by rating from this day on. Earlier ones keep their puzzles for good, the archive still plays them. */
export const RATED_FROM = '2026-12-14'

/** Practice has no day and is always rated. */
export const isRated = (day?: string) => !day || day >= RATED_FROM

export interface Quality<P> {
  /** Same seed, same puzzle. */
  build(seed: number, difficulty: Difficulty, day?: string): P
  /**
   * How much reasoning a person needs, on a scale of the game's own. `Infinity` means they would have to guess.
   * Client and server have to agree on it, so no `Math` function that engines round differently, like `log` or `pow`.
   */
  rate(puzzle: P): number
  /** Ratings that suit a difficulty. Below is dull, above is unfair. */
  bands: Record<Difficulty, readonly [min: number, max: number]>
  /** Puzzles built at most before settling for the closest. */
  tries: number
}

/** How far a rating is from its band. */
export const misfit = (rating: number, [min, max]: readonly [min: number, max: number]) => Math.max(min - rating, rating - max, 0)

/** Seed of the nth candidate. The first one is the puzzle's own. */
const candidateSeed = (seed: number, n: number) => (seed + Math.imul(n, 0x9e3779b9)) >>> 0

/** The first candidate whose rating suits the difficulty, or the closest of all. */
export function pickRated<P>({ build, rate, bands, tries }: Quality<P>, seed: number, difficulty: Difficulty, day?: string): P {
  let best = build(seed, difficulty, day)
  let gap = misfit(rate(best), bands[difficulty])
  for (let n = 1; n < tries && gap; n++) {
    const puzzle = build(candidateSeed(seed, n), difficulty, day)
    const next = misfit(rate(puzzle), bands[difficulty])
    if (next < gap) [best, gap] = [puzzle, next]
  }
  return best
}
