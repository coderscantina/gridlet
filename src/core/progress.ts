import { createGlobalState, useStorage } from '@vueuse/core'
import { computed } from 'vue'
import { dayKey } from '@/lib/dates'
import type { PastResult, Saved } from './contract'
import { streakOf } from './streak'
import type { Difficulty } from './types'

/** Stored per solved daily on this device. The server gets its own copy with the finished board, see `outbox.ts`. */
export interface DailyResult {
  ms: number
  hints: number
  undos: number
  /** Ink spent on corrections. Missing on results from before there was ink. */
  drops?: number
  finishedAt: number
}

export interface GameStats {
  daily: Record<string, DailyResult>
  trainingSolved: number
  bestMs: Partial<Record<Difficulty, number>>
}

export interface WinOutcome {
  personalBest: boolean
  streak: number
  earnedFreeze: boolean
}

/** Results from before there was ink can't tell, and don't count. */
export const isFlawless = ({ hints, drops }: DailyResult) => !hints && drops === 0

const emptyStats = (): GameStats => ({ daily: {}, trainingSolved: 0, bestMs: {} })

export const useProgress = createGlobalState(() => {
  const store = useStorage<Record<string, GameStats>>('gridlet:progress', {}, localStorage)
  /** Stays the day the app was opened on, see `startNewDays` in `router.ts`. */
  const today = dayKey()

  const stats = (id: string): GameStats => ({ ...emptyStats(), ...store.value[id] })
  const save = (id: string, next: GameStats) => (store.value = { ...store.value, [id]: next })
  const streak = (id: string) => streakOf(Object.keys(stats(id).daily), today)

  function recordWin(id: string, difficulty: Difficulty, run: Omit<DailyResult, 'finishedAt'>, day: string | null): WinOutcome {
    const s = stats(id)
    const previousBest = s.bestMs[difficulty]
    const personalBest = run.hints === 0 && (previousBest === undefined || run.ms < previousBest)
    const bestMs = personalBest ? { ...s.bestMs, [difficulty]: run.ms } : s.bestMs

    if (day === null) save(id, { ...s, bestMs, trainingSolved: s.trainingSolved + 1 })
    else save(id, { ...s, bestMs, daily: { [day]: { ...run, finishedAt: Date.now() }, ...s.daily } })
    const { count, earnedOn } = streak(id)
    return { personalBest, streak: count, earnedFreeze: day !== null && !s.daily[day] && earnedOn === day }
  }

  /** Adds results from another device. What this one knows stays, it may know more. */
  function restore(results: PastResult[]) {
    const next = { ...store.value }
    for (const { game, day, submittedAt, ...run } of results) {
      const s = { ...emptyStats(), ...next[game] }
      next[game] = { ...s, daily: { [day]: { ...run, finishedAt: submittedAt }, ...s.daily } }
    }
    store.value = next
  }

  /** Best times per game, as they are saved with the account. */
  const bestMs = computed({
    get: (): Saved['bestMs'] => Object.fromEntries(Object.entries(store.value).map(([id, s]) => [id, s.bestMs])),
    set(best) {
      for (const [id, times] of Object.entries(best)) save(id, { ...stats(id), bestMs: times })
    },
  })

  /** Days on which at least one daily was solved, across all games. */
  const activeDays = computed(() => {
    const days = new Map<string, number>()
    for (const s of Object.values(store.value)) {
      for (const day of Object.keys(s.daily ?? {})) days.set(day, (days.get(day) ?? 0) + 1)
    }
    return days
  })

  return {
    today,
    stats,
    streak,
    dailyResult: (id: string, day = today): DailyResult | undefined => stats(id).daily[day],
    recordWin,
    restore,
    bestMs,
    clear: () => (store.value = {}),
    activeDays,
    /** Any daily keeps it alive, and it has freezes of its own. */
    overallStreak: computed(() => streakOf(activeDays.value.keys(), today)),
  }
})
