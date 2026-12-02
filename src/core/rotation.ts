import { createGlobalState, useStorage } from '@vueuse/core'
import { computed, watch } from 'vue'
import { useProgress } from './progress'
import { games, type GameId } from './registry'

/** How many dailies filled a day before players could pick their games. */
const GOAL_BEFORE_PICKS = 4

/** The games a player wants to solve every day. They set the day's goal, every other game stays playable. */
export const useRotation = createGlobalState(() => {
  const progress = useProgress()
  /** Null until the player picks, so new games join by themselves. */
  const picked = useStorage<GameId[] | null>('gridlet:rotation', null, localStorage, {
    serializer: { read: (raw) => JSON.parse(raw) as GameId[] | null, write: JSON.stringify },
  })
  /** When the player last picked, so the later choice wins on all devices. */
  const pickedAt = useStorage('gridlet:rotation-at', 0, localStorage)
  /** The goal of every day the app was opened, so changing the rotation doesn't change the past. */
  const goals = useStorage<Record<string, number>>('gridlet:goals', {}, localStorage)

  const isPicked = (id: GameId) => picked.value?.includes(id) ?? true
  const picks = computed(() => games.filter((game) => isPicked(game.id)))
  const others = computed(() => games.filter((game) => !isPicked(game.id)))

  watch(
    () => picks.value.length,
    (goal) => (goals.value = { ...goals.value, [progress.today]: goal }),
    { immediate: true },
  )

  /** How many dailies fill a day. */
  const goal = (day: string) => (day === progress.today ? picks.value.length : (goals.value[day] ?? GOAL_BEFORE_PICKS))

  return {
    picked,
    pickedAt,
    goals,
    goal,
    picks,
    others,
    isPicked,
    /** Adds or drops a game. The last one stays. */
    toggle(id: GameId) {
      const next = games.map((game) => game.id).filter((other) => isPicked(other) !== (other === id))
      if (!next.length) return
      picked.value = next
      pickedAt.value = Date.now()
    },
    /** 0..1: how much of the day's goal was met. Any daily counts, also one that isn't in the rotation. */
    level: (day: string) => Math.min(1, (progress.days.value.get(day)?.length ?? 0) / goal(day)),
  }
})
