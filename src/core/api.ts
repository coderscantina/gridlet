import type {
  AuthenticationResponseJSON,
  PublicKeyCredentialCreationOptionsJSON,
  PublicKeyCredentialRequestOptionsJSON,
  RegistrationResponseJSON,
} from '@simplewebauthn/browser'
import type { FriendDay, Invite, Leaderboard, Player, Progress, ResultInput, Saved } from './contract'
import type { GameId } from './registry'

export class ApiError extends Error {
  constructor(
    /** HTTP status, or 0 when the server couldn't be reached. */
    readonly status: number,
    readonly code: string,
  ) {
    super(code)
  }
}

async function request<T = void>(method: string, path: string, body?: unknown): Promise<T> {
  let response: Response
  try {
    response = await fetch(`/api/${path}`, {
      method,
      headers: body === undefined ? undefined : { 'content-type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
  } catch {
    throw new ApiError(0, 'offline')
  }
  if (response.status === 204) return undefined as T
  const data = await response.json().catch(() => null)
  if (!response.ok || data === null) throw new ApiError(response.status, data?.error ?? 'internal')
  return data as T
}

export const api = {
  joinOptions: (name: string) => request<PublicKeyCredentialCreationOptionsJSON>('POST', 'join/options', { name }),
  join: (passkey: RegistrationResponseJSON) => request<Player>('POST', 'join', passkey),
  loginOptions: () => request<PublicKeyCredentialRequestOptionsJSON>('POST', 'login/options'),
  login: (passkey: AuthenticationResponseJSON) => request<Player>('POST', 'login', passkey),
  logout: () => request('POST', 'logout'),
  me: () => request<Player>('GET', 'me'),
  rename: (name: string) => request<Player>('PATCH', 'me', { name }),
  deleteMe: () => request('DELETE', 'me'),
  passkeyOptions: () => request<PublicKeyCredentialCreationOptionsJSON>('POST', 'me/passkeys/options'),
  addPasskey: (passkey: RegistrationResponseJSON) => request('POST', 'me/passkeys', passkey),
  progress: (from: string) => request<Progress>('GET', `me/progress/${from}`),
  save: (saved: Saved) => request('PUT', 'me/progress', saved),
  invite: () => request<Invite>('POST', 'friends/invites'),
  invitedBy: ({ from, token }: Invite) => request<string>('GET', `friends/invites/${from}/${token}`),
  acceptInvite: ({ from, token }: Invite) => request('POST', `friends/invites/${from}/${token}`),
  removeFriend: (id: string) => request('DELETE', `friends/${id}`),
  friends: (day: string) => request<FriendDay[]>('GET', `friends/days/${day}`),
  submit: (game: GameId, day: string, result: ResultInput) => request('PUT', `results/${game}/${day}`, result),
  leaderboard: (game: GameId, day: string) => request<Leaderboard>('GET', `leaderboards/${game}/${day}`),
}
