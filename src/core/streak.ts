import { addDays, daysBetween } from '@/lib/dates'

export interface Streak {
  count: number
  max: number
  /** Ready to cover a missed day. */
  freezes: number
  /** True while missed days are being covered, until the next solved daily or until the freezes run out. */
  frozen: boolean
  /** Missed days a freeze covered. */
  covered: string[]
  /** The last day that brought a new freeze. */
  earnedOn?: string
}

export const MAX_FREEZES = 2
const FREEZE_EVERY = 7

/**
 * Plays a streak from its first day on. Nothing but the solved days is stored, so a streak always
 * comes out the same, also after results from another device were added.
 */
export function streakOf(days: Iterable<string>, today: string): Streak {
  const streak: Streak = { count: 0, max: 0, freezes: 1, frozen: false, covered: [] }
  let last: string | undefined
  const cover = (missed: number) => {
    for (let i = 1; i <= missed; i++) streak.covered.push(addDays(last!, i))
  }
  for (const day of [...new Set(days)].sort()) {
    const missed = last ? daysBetween(last, day) - 1 : 0
    if (missed > streak.freezes) streak.count = 0
    else {
      cover(missed)
      streak.freezes -= missed
    }
    streak.count++
    streak.max = Math.max(streak.max, streak.count)
    if (streak.count % FREEZE_EVERY === 0 && streak.freezes < MAX_FREEZES) {
      streak.freezes++
      streak.earnedOn = day
    }
    last = day
  }
  const missed = last ? daysBetween(last, today) - 1 : 0
  if (missed > streak.freezes) streak.count = 0
  else if (missed > 0) {
    cover(missed)
    streak.frozen = true
  }
  return streak
}
