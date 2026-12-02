import type { Invite, Player, Saved } from '@/core/contract'
import { rankKey, type Challenge, type Passkey, type Result, type Store } from './store'

const byRank = (a: Result, b: Result) => (rankKey(a) < rankKey(b) ? -1 : 1)

/** For tests and the dev server. Everything is gone after a restart. */
export function memoryStore(): Store {
  const challenges = new Map<string, { challenge: Challenge; expiresAt: number }>()
  const players = new Map<string, { player: Player; passkeys: Map<string, Passkey>; sessions: Map<string, number>; saved?: Saved }>()
  const invites = new Map<string, number>()
  const friends = new Set<string>()
  let results: Result[] = []
  const inviteKey = ({ from, token }: Invite) => `${from} ${token}`
  const board = (game: string, day: string) => results.filter((r) => !r.unranked && r.game === game && r.day === day).sort(byRank)

  return {
    async putChallenge(id, challenge, expiresAt) {
      challenges.set(id, { challenge, expiresAt })
    },
    async takeChallenge(id, now) {
      const entry = challenges.get(id)
      challenges.delete(id)
      return entry && entry.expiresAt > now ? entry.challenge : null
    },
    async createPlayer(player, passkey) {
      players.set(player.id, { player, passkeys: new Map([[passkey.id, passkey]]), sessions: new Map() })
    },
    async getPlayers(ids) {
      return ids.flatMap((id) => players.get(id)?.player ?? [])
    },
    async renamePlayer(player) {
      const entry = players.get(player.id)
      if (entry) entry.player = player
    },
    async deletePlayer(id) {
      players.delete(id)
      results = results.filter((r) => r.playerId !== id)
      for (const pair of friends) if (pair.split(' ').includes(id)) friends.delete(pair)
      for (const key of invites.keys()) if (key.startsWith(`${id} `)) invites.delete(key)
    },
    async getPasskeys(playerId) {
      return [...(players.get(playerId)?.passkeys.values() ?? [])]
    },
    async putPasskey(playerId, passkey) {
      players.get(playerId)?.passkeys.set(passkey.id, passkey)
    },
    async putSession(playerId, tokenHash, expiresAt) {
      players.get(playerId)?.sessions.set(tokenHash, expiresAt)
    },
    async hasSession(playerId, tokenHash, now) {
      return (players.get(playerId)?.sessions.get(tokenHash) ?? 0) > now
    },
    async deleteSession(playerId, tokenHash) {
      players.get(playerId)?.sessions.delete(tokenHash)
    },
    async addResult(result) {
      if (!results.some((r) => r.playerId === result.playerId && r.game === result.game && r.day === result.day)) results.push(result)
    },
    async getResult(playerId, game, day) {
      return results.find((r) => r.playerId === playerId && r.game === game && r.day === day) ?? null
    },
    async getResults(playerId, from) {
      return results.filter((r) => r.playerId === playerId && r.day >= from)
    },
    async getDayResults(playerIds, day) {
      return results.filter((r) => r.day === day && playerIds.includes(r.playerId))
    },
    async putInvite(invite, expiresAt) {
      invites.set(inviteKey(invite), expiresAt)
    },
    async hasInvite(invite, now) {
      return (invites.get(inviteKey(invite)) ?? 0) > now
    },
    async addFriends(a, b) {
      friends.add(`${a} ${b}`).add(`${b} ${a}`)
    },
    async removeFriends(a, b) {
      friends.delete(`${a} ${b}`)
      friends.delete(`${b} ${a}`)
    },
    async getFriends(playerId) {
      return [...friends].flatMap((pair) => (pair.startsWith(`${playerId} `) ? pair.slice(playerId.length + 1) : []))
    },
    async putSaved(playerId, saved) {
      const entry = players.get(playerId)
      if (entry) entry.saved = saved
    },
    async getSaved(playerId) {
      return players.get(playerId)?.saved ?? null
    },
    async topResults(game, day, limit) {
      return board(game, day).slice(0, limit)
    },
    async countResults(game, day, than) {
      return board(game, day).filter((r) => !than || rankKey(r) < rankKey(than)).length
    },
  }
}
