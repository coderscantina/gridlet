import type { Store } from '../api/store'
import type { GameId } from '@/core/registry'

/** Fewer days, or fewer players on a day, say more about who played than about the puzzles. */
const MIN_DAYS = 5
const MIN_PLAYERS = 5
/** Results read per day. */
const MAX_RESULTS = 1000

/** The value below which a share `p` of the values lies. */
export const quantile = (values: readonly number[], p: number) => {
  const sorted = [...values].sort((a, b) => a - b)
  const at = (sorted.length - 1) * p
  const low = sorted[Math.floor(at)]!
  const high = sorted[Math.ceil(at)]!
  return low === high ? low : low + (high - low) * (at - Math.floor(at))
}

/** Rank from 0, equal values share the middle of theirs. */
const ranks = (values: readonly number[]) =>
  values.map((v) => values.reduce((rank, other) => rank + (other < v ? 1 : other === v ? 0.5 : 0), -0.5))

/** Spearman's rank correlation: 1 when both always rise together, 0 when they have nothing to do with each other. */
export function rankCorrelation(a: readonly number[], b: readonly number[]): number {
  const [x, y] = [ranks(a), ranks(b)]
  const mean = (a.length - 1) / 2
  const sum = (p: readonly number[], q: readonly number[]) => p.reduce((total, v, i) => total + (v - mean) * (q[i]! - mean), 0)
  return sum(x, y) / Math.sqrt(sum(x, x) * sum(y, y))
}

export interface RealTimes {
  /** Days with enough players, and their median time. */
  days: { day: string; rating: number; ms: number }[]
  /** Null when there are too few of them. */
  correlation: number | null
}

/** Compares the ratings of past dailies to how long players took. Runs with hints are left out, a hint shortens the time. */
export async function realTimes(
  store: Pick<Store, 'topResults'>,
  game: GameId,
  days: readonly string[],
  rate: (day: string) => number,
): Promise<RealTimes> {
  const results = await Promise.all(days.map((day) => store.topResults(game, day, MAX_RESULTS)))
  const rated = days.flatMap((day, i) => {
    const times = results[i]!.filter(({ hints }) => !hints).map(({ ms }) => ms)
    return times.length < MIN_PLAYERS ? [] : [{ day, rating: rate(day), ms: quantile(times, 0.5) }]
  })
  if (rated.length < MIN_DAYS) return { days: rated, correlation: null }
  const correlation = rankCorrelation(
    rated.map(({ rating }) => rating),
    rated.map(({ ms }) => ms),
  )
  return { days: rated, correlation }
}
