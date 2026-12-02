import type { Invite, Player, Saved } from '@/core/contract'
import { inkSpent } from '@/core/ink'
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
  /** Ink spent on corrections, at most the reserve. Missing on results from before there was ink. */
  drops?: number
  submittedAt: number
  /** Solved from the calendar, after its day was over. */
  late?: true
  /** Late, or arrived after the day's leaderboard had closed. Counts for the player, but isn't ranked. */
  unranked?: true
  track?: string
}

export interface Store {
  putChallenge(id: string, challenge: Challenge, expiresAt: number): Promise<void>
  /** Returns the challenge and deletes it, so each one works once. */
  takeChallenge(id: string, now: number): Promise<Challenge | null>

  createPlayer(player: Player, passkey: Passkey): Promise<void>
  getPlayers(ids: string[]): Promise<Player[]>
  renamePlayer(player: Player): Promise<void>
  /** Deletes the player with everything stored about them. */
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
  /** All of a player's results from this day on, ranked or not. */
  getResults(playerId: string, from: string): Promise<Result[]>
  /** Results of several players on one day, in any order. */
  getDayResults(playerIds: string[], day: string): Promise<Result[]>

  putInvite(invite: Invite, expiresAt: number): Promise<void>
  hasInvite(invite: Invite, now: number): Promise<boolean>
  /** Friendship always goes both ways. */
  addFriends(a: string, b: string): Promise<void>
  removeFriends(a: string, b: string): Promise<void>
  getFriends(playerId: string): Promise<string[]>

  putSaved(playerId: string, saved: Saved): Promise<void>
  getSaved(playerId: string): Promise<Saved | null>
  /** The best `limit` results, best first. */
  topResults(game: GameId, day: string, limit: number): Promise<Result[]>
  /** How many results there are, or how many are better than `than`. */
  countResults(game: GameId, day: string, than?: Result): Promise<number>
}

/** Corrections count from this daily on, so nobody's earlier result moves. */
const INK_FROM = '2026-12-04'
export const countsInk = (day: string) => day >= INK_FROM

/**
 * Sorts results as text, best first: fewest hints and corrections, weighed into one number that nobody gets
 * to see, then time, then whoever was there first. The player id at the end keeps two results from ever being equal.
 */
export const rankKey = ({ day, hints, drops = 0, ms, submittedAt, playerId }: Result) => {
  const flaws = countsInk(day) ? String(inkSpent(hints, drops)).padStart(5, '0') : String(hints).padStart(4, '0')
  return [flaws, String(ms).padStart(9, '0'), String(submittedAt).padStart(13, '0'), playerId].join('#')
}
