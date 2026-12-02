import type { Saved } from './contract'
import { isGameId } from './verify'
import { difficulties } from './types'

/** Merging what two devices know about a player. No Vue in here, the API imports it. */

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value)
const isCount = (value: unknown, max: number): value is number =>
  Number.isSafeInteger(value) && (value as number) >= 0 && (value as number) <= max
const isDifficulty = (value: string) => (difficulties as readonly string[]).includes(value)

/** Null when a client sends anything else. */
export function readSaved({ bestMs, picks, pickedAt, goals }: Record<string, unknown>): Saved | null {
  const validBest =
    isRecord(bestMs) &&
    Object.entries(bestMs).every(
      ([game, times]) =>
        isGameId(game) && isRecord(times) && Object.entries(times).every(([level, ms]) => isDifficulty(level) && isCount(ms, 999_999_999)),
    )
  const validPicks =
    picks === null ||
    (Array.isArray(picks) &&
      picks.length > 0 &&
      picks.every((id) => typeof id === 'string' && isGameId(id)) &&
      new Set(picks).size === picks.length)
  const validGoals = isRecord(goals) && Object.entries(goals).every(([day, goal]) => /^\d{4}-\d{2}-\d{2}$/.test(day) && isCount(goal, 99))
  return validBest && validPicks && validGoals && isCount(pickedAt, Number.MAX_SAFE_INTEGER)
    ? ({ bestMs, picks, pickedAt, goals } as Saved)
    : null
}

/** The better times, the later picks and all goals, the lower one where both know a day. Both devices end up with the same. */
export function mergeSaved(mine: Saved, theirs: Saved): Saved {
  const bestMs = { ...mine.bestMs }
  for (const [game, times] of Object.entries(theirs.bestMs)) {
    const best = { ...bestMs[game as keyof typeof bestMs] }
    for (const level of difficulties) {
      const ms = Math.min(best[level] ?? Infinity, times[level] ?? Infinity)
      if (ms < Infinity) best[level] = ms
    }
    bestMs[game as keyof typeof bestMs] = best
  }
  const { picks, pickedAt } = theirs.pickedAt > mine.pickedAt ? theirs : mine
  const goals = { ...mine.goals }
  for (const [day, goal] of Object.entries(theirs.goals)) goals[day] = Math.min(goal, goals[day] ?? goal)
  return { bestMs, picks, pickedAt, goals }
}
