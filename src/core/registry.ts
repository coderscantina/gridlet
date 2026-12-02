import { fuse } from '@/games/fuse'
import { plots } from '@/games/plots'
import { trail } from '@/games/trail'
import { weave } from '@/games/weave'
import type { Difficulty } from './types'

/** Add a game here and give it an i18n entry under `games.<id>`. That's all. */
export const games = [trail, plots, weave, fuse] as const

export type Game = (typeof games)[number]
export type GameId = Game['id']

export const findGame = (id: string): Game | undefined => games.find((g) => g.id === id)

/** Dailies ramp up through the week: gentle Monday, tough weekend. */
export function dailyDifficulty(day: string): Difficulty {
  const weekday = (new Date(`${day}T12:00:00Z`).getUTCDay() + 6) % 7
  if (weekday === 0) return 'easy'
  return weekday >= 4 ? 'hard' : 'medium'
}
