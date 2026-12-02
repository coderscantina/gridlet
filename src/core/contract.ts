import type { Grade } from './ink'

/** What the app and the API send each other. */

export const NAME_MIN = 2
export const NAME_MAX = 20

export interface Player {
  id: string
  name: string
}

/** A solved daily. `state` is the finished board, so the server can check it. */
export interface ResultInput {
  ms: number
  hints: number
  undos: number
  /** Cells drawn more than once. Only for games with ink. */
  redraws?: number
  state: unknown
}

export interface LeaderboardEntry {
  rank: number
  name: string
  ms: number
  hints: number
  /** Only where the leaderboard counts it. */
  grade?: Grade
  you: boolean
}

export interface Leaderboard {
  /** How many players solved this daily. */
  players: number
  top: LeaderboardEntry[]
  /** The signed-in player's entry, also when it is in `top`. */
  you: LeaderboardEntry | null
}

/** Trims a nickname and folds runs of whitespace. Null when it can't be used. */
export function cleanName(input: unknown): string | null {
  if (typeof input !== 'string') return null
  // Control, format and bidi characters could hide or reorder text on the leaderboard.
  const name = input.normalize('NFC').replace(/\s+/gu, ' ').trim()
  const length = [...name].length
  return length >= NAME_MIN && length <= NAME_MAX && !/\p{C}/u.test(name) ? name : null
}
