import { createHash, randomBytes } from 'node:crypto'
import {
  generateAuthenticationOptions,
  generateRegistrationOptions,
  verifyAuthenticationResponse,
  verifyRegistrationResponse,
  type AuthenticationResponseJSON,
  type RegistrationResponseJSON,
} from '@simplewebauthn/server'
import { cleanName, type Leaderboard, type LeaderboardEntry, type Player, type Progress } from '@/core/contract'
import { dailyDifficulty } from '@/core/daily'
import { inkReserve } from '@/core/ink'
import { readSaved } from '@/core/saved'
import { isGameId, verifyDaily } from '@/core/verify'
import type { GameId } from '@/core/registry'
import { isDayKey, LAUNCH_DAY } from '@/lib/dates'
import { countsInk, rankKey, type Challenge, type Passkey, type Result, type Store } from './store'

const HOUR = 3_600_000
const CHALLENGE_MS = 5 * 60_000
/** Browsers cap cookies at 400 days. Every visit starts the year again. */
const SESSION_MS = 365 * 24 * HOUR
const MAX_BODY = 32_768
const TOP = 10
/** Nobody solves a board this fast. Stops only the laziest fakes, the clock runs on the player's device. */
const MIN_SOLVE_MS = 3_000
/** How long after a day is over everywhere a result still counts, for players who were offline. */
const GRACE_MS = 48 * HOUR

class HttpError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
  ) {
    super(code)
  }
}

interface Session {
  player: Player
  tokenHash: string
  token: string
}

interface Context {
  req: Request
  /** Values of the route's capture groups. */
  params: string[]
}

const hash = (token: string) => createHash('sha256').update(token).digest('base64url')
const randomId = () => randomBytes(16).toString('base64url')
const json = (body: unknown, headers?: HeadersInit) => Response.json(body, { headers })
const done = (headers?: HeadersInit) => new Response(null, { status: 204, headers })

async function readBody(req: Request): Promise<Record<string, unknown>> {
  const text = await req.text()
  if (text.length > MAX_BODY) throw new HttpError(413, 'too-large')
  try {
    const body: unknown = JSON.parse(text)
    if (typeof body === 'object' && body !== null) return body as Record<string, unknown>
  } catch {
    // Falls through to the error below.
  }
  throw new HttpError(400, 'bad-request')
}

const isCount = (value: unknown, max: number): value is number =>
  Number.isSafeInteger(value) && (value as number) >= 0 && (value as number) <= max

/** Whether there is a daily for this calendar day yet, anywhere on Earth: UTC+14 starts it first. */
const hasStarted = (day: string, now: number) => isDayKey(day) && day >= LAUNCH_DAY && now >= Date.parse(`${day}T00:00:00Z`) - 14 * HOUR

/** Whether the leaderboard still takes results. UTC-12 ends a day last. */
const isOpen = (day: string, now: number) => now < Date.parse(`${day}T00:00:00Z`) + 36 * HOUR + GRACE_MS

/** The API as a plain function, so the Lambda, the dev server and the tests run the same code. */
export function createApp({ store, origin, now = Date.now }: { store: Store; origin: string; now?: () => number }) {
  const rpID = new URL(origin).hostname
  const secure = origin.startsWith('https:')
  const cookieName = secure ? '__Host-session' : 'session'
  const cookie = (value: string, maxAge: number) => ({
    'set-cookie': `${cookieName}=${value}; Path=/; Max-Age=${maxAge}; HttpOnly; SameSite=Strict${secure ? '; Secure' : ''}`,
  })

  async function startSession(playerId: string, token: string = randomBytes(32).toString('base64url')) {
    await store.putSession(playerId, hash(token), now() + SESSION_MS)
    return cookie(`${playerId}.${token}`, SESSION_MS / 1000)
  }

  async function findSession(req: Request): Promise<Session | null> {
    const pair = req.headers
      .get('cookie')
      ?.split('; ')
      .find((c) => c.startsWith(`${cookieName}=`))
    const [playerId, token] = pair?.slice(cookieName.length + 1).split('.') ?? []
    if (!playerId || !token || !(await store.hasSession(playerId, hash(token), now()))) return null
    const [player] = await store.getPlayers([playerId])
    return player ? { player, token, tokenHash: hash(token) } : null
  }

  async function requireSession(req: Request) {
    const session = await findSession(req)
    if (!session) throw new HttpError(401, 'signed-out')
    return session
  }

  async function registration(kind: 'join' | 'add', player: Player, passkeys: Passkey[]) {
    const options = await generateRegistrationOptions({
      rpName: 'Gridlet',
      rpID,
      userID: new Uint8Array(Buffer.from(player.id, 'base64url')),
      userName: player.name,
      userDisplayName: player.name,
      excludeCredentials: passkeys,
      authenticatorSelection: { residentKey: 'required', userVerification: 'required' },
    })
    await store.putChallenge(options.challenge, { kind, player }, now() + CHALLENGE_MS)
    return json(options)
  }

  /** Checks a new passkey and returns it with the challenge it answers. */
  async function registered(req: Request, kind: 'join' | 'add') {
    const body = await readBody(req)
    let challenge: Challenge | null = null
    const verification = await verifyRegistrationResponse({
      response: body as unknown as RegistrationResponseJSON,
      expectedChallenge: async (id) => (challenge = await store.takeChallenge(id, now()))?.kind === kind,
      expectedOrigin: origin,
      expectedRPID: rpID,
    }).catch(() => null)
    // The callback above runs inside the library, which TypeScript can't see.
    const answered = challenge as Challenge | null
    if (!verification?.verified || !answered || answered.kind === 'login') throw new HttpError(400, 'passkey-rejected')
    const { id, publicKey, counter, transports = [] } = verification.registrationInfo.credential
    return { player: answered.player, passkey: { id, publicKey, counter, transports } satisfies Passkey }
  }

  async function ranked(results: Result[], firstRank: number, you?: string): Promise<LeaderboardEntry[]> {
    const names = new Map((await store.getPlayers(results.map((r) => r.playerId))).map((p) => [p.id, p.name]))
    return results.map(({ playerId, ms, hints, drops = 0 }, i) => ({
      rank: firstRank + i,
      name: names.get(playerId) ?? '–',
      ms,
      hints,
      corrected: drops > 0,
      you: playerId === you,
    }))
  }

  const routes: [method: string, path: RegExp, handler: (ctx: Context) => Promise<Response>][] = [
    [
      'POST',
      /^\/api\/join\/options$/,
      async ({ req }) => {
        const name = cleanName((await readBody(req)).name)
        if (!name) throw new HttpError(400, 'bad-name')
        return registration('join', { id: randomId(), name }, [])
      },
    ],
    [
      'POST',
      /^\/api\/join$/,
      async ({ req }) => {
        const { player, passkey } = await registered(req, 'join')
        await store.createPlayer(player, passkey)
        return json(player, await startSession(player.id))
      },
    ],
    [
      'POST',
      /^\/api\/login\/options$/,
      async () => {
        const options = await generateAuthenticationOptions({ rpID, userVerification: 'required' })
        await store.putChallenge(options.challenge, { kind: 'login' }, now() + CHALLENGE_MS)
        return json(options)
      },
    ],
    [
      'POST',
      /^\/api\/login$/,
      async ({ req }) => {
        const response = (await readBody(req)) as unknown as AuthenticationResponseJSON
        const playerId = response.response?.userHandle
        if (typeof playerId !== 'string' || !playerId) throw new HttpError(400, 'passkey-rejected')
        const [player] = await store.getPlayers([playerId])
        const passkey = (await store.getPasskeys(playerId)).find((p) => p.id === response.id)
        if (!player || !passkey) throw new HttpError(404, 'unknown-passkey')
        const verification = await verifyAuthenticationResponse({
          response,
          expectedChallenge: async (id) => (await store.takeChallenge(id, now()))?.kind === 'login',
          expectedOrigin: origin,
          expectedRPID: rpID,
          credential: passkey,
        }).catch(() => null)
        if (!verification?.verified) throw new HttpError(400, 'passkey-rejected')
        const { newCounter } = verification.authenticationInfo
        if (newCounter !== passkey.counter) await store.putPasskey(playerId, { ...passkey, counter: newCounter })
        return json(player, await startSession(playerId))
      },
    ],
    [
      'POST',
      /^\/api\/logout$/,
      async ({ req }) => {
        const session = await findSession(req)
        if (session) await store.deleteSession(session.player.id, session.tokenHash)
        return done(cookie('', 0))
      },
    ],
    [
      'GET',
      /^\/api\/me$/,
      async ({ req }) => {
        const { player, token } = await requireSession(req)
        return json(player, await startSession(player.id, token))
      },
    ],
    [
      'PATCH',
      /^\/api\/me$/,
      async ({ req }) => {
        const { player } = await requireSession(req)
        const name = cleanName((await readBody(req)).name)
        if (!name) throw new HttpError(400, 'bad-name')
        await store.renamePlayer({ ...player, name })
        return json({ ...player, name })
      },
    ],
    [
      'DELETE',
      /^\/api\/me$/,
      async ({ req }) => {
        const { player } = await requireSession(req)
        await store.deletePlayer(player.id)
        return done(cookie('', 0))
      },
    ],
    [
      'POST',
      /^\/api\/me\/passkeys\/options$/,
      async ({ req }) => {
        const { player } = await requireSession(req)
        return registration('add', player, await store.getPasskeys(player.id))
      },
    ],
    [
      'POST',
      /^\/api\/me\/passkeys$/,
      async ({ req }) => {
        const session = await requireSession(req)
        const { player, passkey } = await registered(req, 'add')
        if (player.id !== session.player.id) throw new HttpError(400, 'passkey-rejected')
        await store.putPasskey(player.id, passkey)
        return done()
      },
    ],
    [
      'GET',
      /^\/api\/me\/progress\/(\d{4}-\d{2}-\d{2})$/,
      async ({ req, params: [from = ''] }) => {
        const { player } = await requireSession(req)
        const [results, saved] = await Promise.all([store.getResults(player.id, from), store.getSaved(player.id)])
        return json({
          results: results.map(({ game, day, ms, hints, undos, drops, late, submittedAt }) => ({
            game,
            day,
            ms,
            hints,
            undos,
            // Nobody counted ink yet, so 0 would claim a flawless run.
            ...(countsInk(day) && { drops }),
            ...(late && { late }),
            submittedAt,
          })),
          saved,
        } satisfies Progress)
      },
    ],
    [
      'PUT',
      /^\/api\/me\/progress$/,
      async ({ req }) => {
        const { player } = await requireSession(req)
        const saved = readSaved(await readBody(req))
        if (!saved) throw new HttpError(400, 'bad-request')
        await store.putSaved(player.id, saved)
        return done()
      },
    ],
    [
      'PUT',
      /^\/api\/results\/([a-z]+)\/(\d{4}-\d{2}-\d{2})$/,
      async ({ req, params: [game = '', day = ''] }) => {
        const { player } = await requireSession(req)
        if (!isGameId(game)) throw new HttpError(404, 'not-found')
        const { ms, hints, undos, drops, late, state } = await readBody(req)
        if (!isCount(ms, 999_999_999) || ms < MIN_SOLVE_MS || !isCount(hints, 9_999) || !isCount(undos, 1e6))
          throw new HttpError(400, 'bad-request')
        if (drops !== undefined && !isCount(drops, 1e6)) throw new HttpError(400, 'bad-request')
        if (!hasStarted(day, now())) throw new HttpError(422, 'day-closed')
        if (!verifyDaily(game, day, state)) throw new HttpError(422, 'not-solved')
        const reserve = countsInk(day) ? inkReserve[dailyDifficulty(day)] : 0
        // An app from before there was ink doesn't count corrections. It loses half the reserve.
        const spent = Math.min(drops ?? Math.round(reserve / 2), reserve)
        const result = { playerId: player.id, game, day, ms, hints, undos, drops: spent, submittedAt: now() }
        if (late === true) await store.addResult({ ...result, late, unranked: true })
        else await store.addResult(isOpen(day, now()) ? result : { ...result, unranked: true })
        return done()
      },
    ],
    [
      'GET',
      /^\/api\/leaderboards\/([a-z]+)\/(\d{4}-\d{2}-\d{2})$/,
      async ({ req, params: [game = '', day = ''] }) => {
        if (!isGameId(game)) throw new HttpError(404, 'not-found')
        return json(await leaderboard(game, day, (await findSession(req))?.player.id))
      },
    ],
  ]

  async function leaderboard(game: GameId, day: string, playerId?: string): Promise<Leaderboard> {
    const own = playerId ? await store.getResult(playerId, game, day) : null
    const mine = own?.unranked ? null : own
    const [best, better, total] = await Promise.all([
      store.topResults(game, day, TOP),
      mine ? store.countResults(game, day, mine) : 0,
      store.countResults(game, day),
    ])
    // The index can lag behind a result that was just stored, so the player's own is merged in here.
    const others = best.filter((r) => r.playerId !== playerId)
    const top = (mine ? [...others, mine] : others).sort((a, b) => (rankKey(a) < rankKey(b) ? -1 : 1)).slice(0, TOP)
    const entries = await ranked(top, 1, playerId)
    const you = entries.find((e) => e.you) ?? (mine ? (await ranked([mine], better + 1, playerId))[0]! : null)
    return { players: Math.max(total, better + (mine ? 1 : 0)), top: entries, you }
  }

  return async function handle(req: Request): Promise<Response> {
    const { pathname } = new URL(req.url)
    let response: Response
    try {
      // Session cookies are SameSite=Strict, but sibling subdomains count as the same site.
      if (req.method !== 'GET' && req.headers.get('origin') !== origin) throw new HttpError(403, 'wrong-origin')
      const route = routes.find(([method, path]) => method === req.method && path.test(pathname))
      if (!route) throw new HttpError(404, 'not-found')
      response = await route[2]({ req, params: route[1].exec(pathname)!.slice(1) })
    } catch (error) {
      if (!(error instanceof HttpError)) console.error(error)
      const { status, code } = error instanceof HttpError ? error : { status: 500, code: 'internal' }
      response = Response.json({ error: code }, { status })
    }
    response.headers.set('cache-control', 'no-store')
    return response
  }
}
