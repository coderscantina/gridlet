import { createGlobalState, useDebounceFn, useEventListener } from '@vueuse/core'
import { computed, watch } from 'vue'
import { addDays, LAUNCH_DAY } from '@/lib/dates'
import { api } from './api'
import type { Saved } from './contract'
import { usePlayer } from './player'
import { useProgress } from './progress'
import { useRotation } from './rotation'
import { mergeSaved } from './saved'

/** Results of the last days can still arrive from another device that was offline. */
const RECENT_DAYS = 5
const PAUSE_MS = 60_000

/**
 * Keeps a player's progress the same on all their devices. Daily results reach the server through the outbox
 * and come back here, the rest is merged and saved as one small document. Nothing needs a connection to play.
 */
export const useSync = createGlobalState(() => {
  const { player, owner, asPlayer } = usePlayer()
  const progress = useProgress()
  const rotation = useRotation()
  /** What the server has, to send only changes. Null until it was asked. */
  let remote: string | null = null
  let pulledAt = 0
  let pulling = false

  const saved = computed<Saved>({
    get: () => ({
      bestMs: progress.bestMs.value,
      picks: rotation.picked.value,
      pickedAt: rotation.pickedAt.value,
      goals: rotation.goals.value,
    }),
    set({ bestMs, picks, pickedAt, goals }) {
      progress.bestMs.value = bestMs
      rotation.picked.value = picks
      rotation.pickedAt.value = pickedAt
      rotation.goals.value = { ...goals, [progress.today]: rotation.picks.value.length }
    },
  })

  async function push() {
    const next = JSON.stringify(saved.value)
    if (!player.value || remote === null || next === remote) return
    await asPlayer(() => api.save(saved.value))
    remote = next
  }

  /** Everything when someone signs in and on every start, only the last days after that. */
  async function pull() {
    const id = player.value?.id
    if (!id || pulling || Date.now() - pulledAt < PAUSE_MS) return
    pulling = true
    try {
      const from = remote === null ? LAUNCH_DAY : addDays(progress.today, -RECENT_DAYS)
      const { results, saved: theirs } = await asPlayer(() => api.progress(from))
      if (player.value?.id !== id) return
      // Someone else played here before. Their progress is safe with their own account.
      if (owner.value && owner.value !== id) {
        progress.clear()
        saved.value = { bestMs: {}, picks: null, pickedAt: 0, goals: {} }
      }
      owner.value = id
      pulledAt = Date.now()
      progress.restore(results)
      if (theirs) saved.value = mergeSaved(saved.value, theirs)
      remote = JSON.stringify(theirs)
      await push()
    } finally {
      pulling = false
      if (player.value?.id !== id) later()
    }
  }

  // Offline or a hiccup: the next start, sign-in or return to the app tries again.
  const later = () => void pull().catch(() => undefined)
  const pushSoon = useDebounceFn(() => push().catch(() => undefined), 2000)

  useEventListener(window, 'online', later)
  useEventListener(document, 'visibilitychange', () => document.visibilityState === 'visible' && later())
  watch(saved, pushSoon)
  watch(
    () => player.value?.id,
    () => {
      remote = null
      pulledAt = 0
      later()
    },
    { immediate: true },
  )
})
