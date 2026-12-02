import { createGlobalState, useStorage } from '@vueuse/core'
import { computed } from 'vue'
import { addDays, dayKey, daysBetween } from '@/lib/dates'
import type { Difficulty } from './types'

/** Stored per solved daily on this device. The server gets its own copy with the finished board, see `outbox.ts`. */
export interface DailyResult {
  seed: number
  difficulty: Difficulty
  ms: number
  hints: number
  undos: number
  /** Ink spent on corrections. Missing on results from before there was ink. */
  drops?: number
  finishedAt: number
}

export interface GameStats {
  daily: Record<string, DailyResult>
  streak: number
  maxStreak: number
  lastDaily: string | null
  freezes: number
  trainingSolved: number
  bestMs: Partial<Record<Difficulty, number>>
}

export interface Streak {
  count: number
  /** True when missed days are being covered by freezes. */
  frozen: boolean
}

export interface WinOutcome {
  personalBest: boolean
  streak: number
  earnedFreeze: boolean
}

/** Results from before there was ink can't tell, and don't count. */
export const isFlawless = ({ hints, drops }: DailyResult) => !hints && drops === 0

export const MAX_FREEZES = 2
const FREEZE_EVERY = 7

const emptyStats = (): GameStats => ({
  daily: {},
  streak: 0,
  maxStreak: 0,
  lastDaily: null,
  freezes: 1,
  trainingSolved: 0,
  bestMs: {},
})

function liveStreak(stats: GameStats, today: string): Streak {
  if (!stats.lastDaily) return { count: 0, frozen: false }
  const missed = daysBetween(stats.lastDaily, today) - 1
  if (missed <= 0) return { count: stats.streak, frozen: false }
  return missed <= stats.freezes ? { count: stats.streak, frozen: true } : { count: 0, frozen: false }
}

export const useProgress = createGlobalState(() => {
  const store = useStorage<Record<string, GameStats>>('gridlet:progress', {}, localStorage)
  const today = dayKey()

  const stats = (id: string): GameStats => ({ ...emptyStats(), ...store.value[id] })
  const save = (id: string, next: GameStats) => (store.value = { ...store.value, [id]: next })

  function recordWin(id: string, run: Omit<DailyResult, 'finishedAt'>, day: string | null): WinOutcome {
    const s = stats(id)
    const previousBest = s.bestMs[run.difficulty]
    const personalBest = run.hints === 0 && (previousBest === undefined || run.ms < previousBest)
    const bestMs = personalBest ? { ...s.bestMs, [run.difficulty]: run.ms } : s.bestMs

    if (day === null || s.daily[day]) {
      save(id, { ...s, bestMs, trainingSolved: s.trainingSolved + (day === null ? 1 : 0) })
      return { personalBest, streak: liveStreak(s, today).count, earnedFreeze: false }
    }

    const missed = s.lastDaily ? daysBetween(s.lastDaily, day) - 1 : -1
    const continues = missed === 0 || (missed > 0 && missed <= s.freezes)
    const streak = continues ? s.streak + 1 : 1
    const freezesLeft = missed > 0 && continues ? s.freezes - missed : s.freezes
    const earnedFreeze = streak % FREEZE_EVERY === 0 && freezesLeft < MAX_FREEZES

    save(id, {
      ...s,
      bestMs,
      daily: { ...s.daily, [day]: { ...run, finishedAt: Date.now() } },
      streak,
      maxStreak: Math.max(s.maxStreak, streak),
      lastDaily: day,
      freezes: freezesLeft + (earnedFreeze ? 1 : 0),
    })
    return { personalBest, streak, earnedFreeze }
  }

  /** Days on which at least one daily was solved, across all games. */
  const activeDays = computed(() => {
    const days = new Map<string, number>()
    for (const s of Object.values(store.value)) {
      for (const day of Object.keys(s.daily ?? {})) days.set(day, (days.get(day) ?? 0) + 1)
    }
    return days
  })

  const overallStreak = computed(() => {
    let day = activeDays.value.has(today) ? today : addDays(today, -1)
    let count = 0
    while (activeDays.value.has(day)) {
      count++
      day = addDays(day, -1)
    }
    return count
  })

  return {
    today,
    stats,
    streak: (id: string) => liveStreak(stats(id), today),
    dailyResult: (id: string, day = today) => stats(id).daily[day],
    recordWin,
    activeDays,
    overallStreak,
  }
})
