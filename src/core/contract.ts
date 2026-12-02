import type { GameId } from './registry'
import type { Difficulty } from './types'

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
  /** Ink spent on corrections. Missing from apps older than ink. */
  drops?: number
  /** Solved from the calendar, after its day was over. */
  late?: true
  /** How the run went, see `track.ts`. */
  track?: string
  state: unknown
}

/** A daily the player solved before, as the server remembers it. */
export interface PastResult extends Omit<ResultInput, 'state'> {
  game: GameId
  day: string
  submittedAt: number
}

/** What else belongs to a player but to no single daily. */
export interface Saved {
  /** Best times per game, practice included. */
  bestMs: Partial<Record<GameId, Partial<Record<Difficulty, number>>>>
  /** The games of the daily run, or null for all. */
  picks: GameId[] | null
  /** When the picks were last changed, the later change wins. */
  pickedAt: number
  /** How many dailies filled a day. */
  goals: Record<string, number>
}

/** Everything that brings a player's progress to another device. */
export interface Progress {
  results: PastResult[]
  saved: Saved | null
}

export interface LeaderboardEntry {
  rank: number
  name: string
  ms: number
  hints: number
  /** Spent ink. With no hints either, the run was flawless. */
  corrected: boolean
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

/** Both parts of an invite link. */
export interface Invite {
  from: string
  token: string
}

/** A player's day as their friends see it. */
export interface FriendDay extends Player {
  you: boolean
  /** Games in which they beat everyone else who played. */
  crowns: number
  results: Partial<Record<GameId, { ms: number; hints: number; corrected: boolean; rank: number }>>
}
