import { dailyDifficulty } from './daily'
import type { DailyResult } from './progress'

/**
 * The long-term goals. All of them are worked out from the solved dailies, so nothing has to be stored,
 * and they are the same on every device.
 */

/** Results from before there was ink can't tell, and don't count. */
export const isFlawless = ({ hints, drops }: Pick<DailyResult, 'hints' | 'drops'>) => !hints && drops === 0

const isHard = (day: string) => dailyDifficulty(day) === 'hard'

interface Goal<Key extends string> {
  key: Key
  have: number
  need: number
}

type Solved = readonly [day: string, result: DailyResult]

/** What a game asks for, rank by rank. Each rank is something new to get good at, not only more of the same. */
const ranks = [
  { key: 'first', need: 1, counts: () => true },
  { key: 'regular', need: 10, counts: () => true },
  { key: 'clean', need: 5, counts: ([, result]: Solved) => isFlawless(result) },
  { key: 'tough', need: 15, counts: ([day]: Solved) => isHard(day) },
  { key: 'master', need: 25, counts: ([day, result]: Solved) => isHard(day) && isFlawless(result) },
] as const

export type Rank = (typeof ranks)[number]['key']
export const RANKS = ranks.length

export interface Mastery {
  /** How many ranks were reached, in order. */
  level: number
  rank: Rank | null
  next: Goal<Rank> | null
}

export function masteryOf(daily: Record<string, DailyResult>): Mastery {
  const solved = Object.entries(daily)
  const goals = ranks.map(({ key, need, counts }) => ({ key, need, have: solved.filter(counts).length }))
  const open = goals.findIndex(({ have, need }) => have < need)
  const level = open === -1 ? RANKS : open
  return { level, rank: goals[level - 1]?.key ?? null, next: goals[level] ?? null }
}

export const feats = ['flawless', 'hard', 'cleanDay', 'everyGame', 'streak', 'month'] as const
export type Feat = (typeof feats)[number]

interface History {
  /** Results per day, whatever the game. */
  days: Map<string, DailyResult[]>
  games: number
  /** Whether the day's goal was met. */
  isFull: (day: string) => boolean
  bestStreak: number
}

/** A day with fewer games than this is too easy to keep clean. */
const CLEAN_DAY_GAMES = 3

const daysInMonth = (month: string) => new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5)), 0)).getUTCDate()

/** The collection. Each feat needs something different, from a single board to a whole month. */
export function featsOf({ days, games, isFull, bestStreak }: History): Goal<Feat>[] {
  const all = [...days]
  const flawless = all.flatMap(([day, results]) => results.filter(isFlawless).map(() => day))
  const full = all.map(([day]) => day).filter(isFull)
  const cleanest = Math.max(
    0,
    ...all.filter(([day, results]) => isFull(day) && results.every(isFlawless)).map(([, results]) => results.length),
  )

  const perMonth = new Map<string, number>()
  for (const day of full) perMonth.set(day.slice(0, 7), (perMonth.get(day.slice(0, 7)) ?? 0) + 1)
  const months = [...perMonth].map(([month, have]) => ({ have, need: daysInMonth(month) }))
  const month = months.sort((a, b) => b.have / b.need - a.have / a.need)[0] ?? { have: 0, need: 31 }

  return [
    { key: 'flawless', have: flawless.length, need: 1 },
    { key: 'hard', have: flawless.filter(isHard).length, need: 1 },
    { key: 'cleanDay', have: cleanest, need: CLEAN_DAY_GAMES },
    { key: 'everyGame', have: Math.max(0, ...all.map(([, results]) => results.length)), need: games },
    { key: 'streak', have: bestStreak, need: 30 },
    { key: 'month', ...month },
  ]
}
