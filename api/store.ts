import { grades, type Grade } from '@/core/ink'
import type { Player } from '@/core/contract'
import type { GameId } from '@/core/registry'

export interface Passkey {
  id: string
  publicKey: Uint8Array<ArrayBuffer>
  /** How often the passkey was used, as it reports it. Synced passkeys stay at 0. */
  counter: number
  transports: string[]
}

/** What a challenge was handed out for. `player` is the player to create or to add a passkey to. */
export type Challenge = { kind: 'join' | 'add'; player: Player } | { kind: 'login' }

export interface Result {
  playerId: string
  game: GameId
  day: string
  ms: number
  hints: number
  undos: number
  redraws?: number
  /** Set on every result of a daily that ranks by ink, and on no other. */
  grade?: Grade
  submittedAt: number
}

export interface Store {
  putChallenge(id: string, challenge: Challenge, expiresAt: number): Promise<void>
  /** Returns the challenge and deletes it, so each one works once. */
  takeChallenge(id: string, now: number): Promise<Challenge | null>

  createPlayer(player: Player, passkey: Passkey): Promise<void>
  getPlayers(ids: string[]): Promise<Player[]>
  renamePlayer(player: Player): Promise<void>
  /** Deletes the player with all passkeys, sessions and results. */
  deletePlayer(id: string): Promise<void>

  getPasskeys(playerId: string): Promise<Passkey[]>
  /** Adds the passkey, or replaces the one with the same id. */
  putPasskey(playerId: string, passkey: Passkey): Promise<void>

  /** Starts a session, or moves the expiry of a running one. Sessions are stored by the hash of their token. */
  putSession(playerId: string, tokenHash: string, expiresAt: number): Promise<void>
  hasSession(playerId: string, tokenHash: string, now: number): Promise<boolean>
  deleteSession(playerId: string, tokenHash: string): Promise<void>

  /** Keeps the first result per player, game and day. Later ones are ignored. */
  addResult(result: Result): Promise<void>
  getResult(playerId: string, game: GameId, day: string): Promise<Result | null>
  /** The best `limit` results, best first. */
  topResults(game: GameId, day: string, limit: number): Promise<Result[]>
  /** How many results there are, or how many are better than `than`. */
  countResults(game: GameId, day: string, than?: Result): Promise<number>
}

/**
 * Sorts results as text, best first: fewest hints, then the ink grade where it counts, then time, then whoever was there first.
 * The player id at the end keeps two results from ever being equal.
 */
export const rankKey = ({ hints, grade, ms, submittedAt, playerId }: Result) =>
  [
    String(hints).padStart(4, '0'),
    ...(grade ? [grades.indexOf(grade)] : []),
    String(ms).padStart(9, '0'),
    String(submittedAt).padStart(13, '0'),
    playerId,
  ].join('#')
