import { createGlobalState, useEventListener, useStorage } from '@vueuse/core'
import { watch } from 'vue'
import { api, ApiError } from './api'
import type { ResultInput } from './contract'
import { usePlayer } from './player'
import { leaderboardKey, queryClient } from './queries'
import type { GameId } from './registry'

interface Submission {
  playerId: string
  game: GameId
  day: string
  result: ResultInput
}

/** Trying again later can't help when the server understood the result and turned it down. */
const isFinal = ({ status }: ApiError) => status >= 400 && status < 500 && ![401, 403, 408, 429].includes(status)

/** Daily results on their way to the server. They wait here while offline and survive a restart. */
export const useOutbox = createGlobalState(() => {
  const { player, asPlayer } = usePlayer()
  const waiting = useStorage<Submission[]>('gridlet:outbox', [], localStorage)
  let sending = false

  async function flush() {
    if (sending) return
    sending = true
    try {
      for (;;) {
        const next = waiting.value.find((s) => s.playerId === player.value?.id)
        if (!next) return
        const { playerId, game, day, result } = next
        try {
          await asPlayer(() => api.submit(game, day, result))
        } catch (error) {
          if (!(error instanceof ApiError) || !isFinal(error)) return
        }
        waiting.value = waiting.value.filter((s) => s.playerId !== playerId || s.game !== game || s.day !== day)
        void queryClient.invalidateQueries({ queryKey: leaderboardKey(game, day) })
        void queryClient.invalidateQueries({ queryKey: ['friends'] })
      }
    } finally {
      sending = false
    }
  }

  useEventListener(window, 'online', flush)
  useEventListener(document, 'visibilitychange', () => document.visibilityState === 'visible' && void flush())
  watch(() => player.value?.id, flush, { immediate: true })

  return {
    flush,
    submit(game: GameId, day: string, result: ResultInput) {
      if (!player.value) return
      waiting.value = [...waiting.value, { playerId: player.value.id, game, day, result }]
      void flush()
    },
    isWaiting: (game: GameId, day: string) =>
      waiting.value.some((s) => s.playerId === player.value?.id && s.game === game && s.day === day),
  }
})
