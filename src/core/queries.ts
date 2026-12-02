import { QueryClient, useQuery } from '@tanstack/vue-query'
import { toValue, type MaybeRefOrGetter } from 'vue'
import { api } from './api'
import { usePlayer } from './player'
import type { GameId } from './registry'

export const queryClient = new QueryClient({ defaultOptions: { queries: { staleTime: 15_000, retry: 1 } } })

export const leaderboardKey = (game: GameId, day: string) => ['leaderboard', game, day] as const

export const useLeaderboard = (game: GameId, day: string, enabled: MaybeRefOrGetter<boolean>) =>
  useQuery({ queryKey: leaderboardKey(game, day), queryFn: () => api.leaderboard(game, day), enabled: () => toValue(enabled) })

export const useFriends = (day: MaybeRefOrGetter<string>) => {
  const { player, asPlayer } = usePlayer()
  return useQuery({
    queryKey: ['friends', () => player.value?.id, () => toValue(day)],
    queryFn: () => asPlayer(() => api.friends(toValue(day))),
    enabled: () => Boolean(player.value),
  })
}
