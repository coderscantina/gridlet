import { QueryClient, useQuery } from '@tanstack/vue-query'
import { toValue, type MaybeRefOrGetter } from 'vue'
import { api } from './api'
import type { GameId } from './registry'

export const queryClient = new QueryClient({ defaultOptions: { queries: { staleTime: 15_000, retry: 1 } } })

export const leaderboardKey = (game: GameId, day: string) => ['leaderboard', game, day] as const

export const useLeaderboard = (game: GameId, day: string, enabled: MaybeRefOrGetter<boolean>) =>
  useQuery({ queryKey: leaderboardKey(game, day), queryFn: () => api.leaderboard(game, day), enabled: () => toValue(enabled) })
