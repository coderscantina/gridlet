import { hashString } from '@/lib/random'
import type { GameId } from './registry'
import type { Difficulty } from './types'

/** Dailies ramp up through the week: gentle Monday, tough weekend. */
export function dailyDifficulty(day: string): Difficulty {
  const weekday = (new Date(`${day}T12:00:00Z`).getUTCDay() + 6) % 7
  if (weekday === 0) return 'easy'
  return weekday >= 4 ? 'hard' : 'medium'
}

/** Same game and day, same puzzle, on every device and on the server. */
export const dailySeed = (game: GameId, day: string) => hashString(`${game}:${day}`)
