import { createGlobalState } from '@vueuse/core'
import { computed, ref } from 'vue'
import { featsOf, masteryOf } from './journey'
import { useProgress } from './progress'
import { games, type GameId } from './registry'
import { useRotation } from './rotation'

/** The day's games as one run, one after the other, and what they add up to over time. */
export const useRun = createGlobalState(() => {
  const progress = useProgress()
  const rotation = useRotation()
  const isFull = (day: string) => rotation.level(day) >= 1

  return {
    isFull,
    solved: (day: string) => games.filter((game) => progress.dailyResult(game.id, day)),
    /** The daily to play next: the picked games in their order, then the others when the day needs more. */
    next: (day: string) =>
      isFull(day) ? undefined : [...rotation.picks.value, ...rotation.others.value].find((game) => !progress.dailyResult(game.id, day)),
    /** The day that was just completed, until its page has celebrated it. */
    finished: ref<string | null>(null),
    mastery: (id: GameId) => masteryOf(progress.stats(id).daily),
    feats: computed(() =>
      featsOf({ days: progress.days.value, games: games.length, isFull, bestStreak: progress.overallStreak.value.max }),
    ),
  }
})
