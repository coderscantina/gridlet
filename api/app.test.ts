import { createHash } from 'node:crypto'
import { CreateTableCommand, DynamoDBClient } from '@aws-sdk/client-dynamodb'
import { beforeEach, describe, expect, it } from 'vitest'
import type { FriendDay, Invite, Leaderboard, Progress, ResultInput, Saved } from '@/core/contract'
import { dailyDifficulty, dailySeed } from '@/core/daily'
import { generateTrail } from '@/games/trail/generator'
import { createApp } from './app'
import { dynamoStore } from './dynamoStore'
import { memoryStore } from './memoryStore'
import type { Store } from './store'

const origin = 'http://localhost:5173'
const day = '2026-12-04'
const noon = Date.parse(`${day}T12:00:00Z`)
const solved = { path: generateTrail(dailySeed('trail', day), dailyDifficulty(day), day).solution }
const run = { ms: 60_000, hints: 0, undos: 0, state: solved }

async function localDynamo(endpoint: string): Promise<Store> {
  const client = new DynamoDBClient({ endpoint, region: 'local', credentials: { accessKeyId: 'x', secretAccessKey: 'x' } })
  const TableName = `test-${crypto.randomUUID()}`
  const key = (hash: string, range: string) => [
    { AttributeName: hash, KeyType: 'HASH' as const },
    { AttributeName: range, KeyType: 'RANGE' as const },
  ]
  await client.send(
    new CreateTableCommand({
      TableName,
      BillingMode: 'PAY_PER_REQUEST',
      AttributeDefinitions: ['pk', 'sk', 'board', 'rank'].map((AttributeName) => ({ AttributeName, AttributeType: 'S' })),
      KeySchema: key('pk', 'sk'),
      GlobalSecondaryIndexes: [{ IndexName: 'board', KeySchema: key('board', 'rank'), Projection: { ProjectionType: 'ALL' } }],
    }),
  )
  return dynamoStore(client, TableName)
}

/** `docker run -p 8000:8000 amazon/dynamodb-local`, then run with DYNAMODB_ENDPOINT=http://localhost:8000. */
const endpoint = process.env.DYNAMODB_ENDPOINT
const stores = [
  { name: 'memory', open: async () => memoryStore() },
  ...(endpoint ? [{ name: 'dynamo', open: () => localDynamo(endpoint) }] : []),
]

describe.each(stores)('API on the $name store', ({ open }) => {
  let store: Store
  let now: number

  beforeEach(async () => {
    store = await open()
    now = noon
  })

  async function signUp(name: string) {
    const id = name.toLowerCase()
    await store.createPlayer({ id, name }, { id: `key-${id}`, publicKey: new Uint8Array([1, 2]), counter: 0, transports: [] })
    await store.putSession(id, createHash('sha256').update('token').digest('base64url'), noon + 3_600_000)
    return `session=${id}.token`
  }

  const call = (method: string, path: string, cookie = '', body?: unknown, from = origin) =>
    createApp({ store, origin, now: () => now })(
      new Request(`${origin}/api/${path}`, {
        method,
        headers: { origin: from, cookie },
        body: body === undefined ? undefined : JSON.stringify(body),
      }),
    )
  const submit = (cookie: string, over: Partial<ResultInput> = {}, on = day) =>
    call('PUT', `results/trail/${on}`, cookie, { ...run, ...over })
  const board = async (cookie = '') => (await (await call('GET', `leaderboards/trail/${day}`, cookie)).json()) as Leaderboard

  it('takes results only from a signed-in player on our own origin', async () => {
    const ada = await signUp('Ada')
    expect((await submit('')).status).toBe(401)
    expect((await submit('session=ada.guess')).status).toBe(401)
    expect((await call('PUT', `results/trail/${day}`, ada, run, 'https://evil.coderscantina.com')).status).toBe(403)
    now = noon + 3_600_001
    expect((await submit(ada)).status).toBe(401)
    expect((await board()).players).toBe(0)
  })

  it('ranks by flaws, then time, and keeps the first result', async () => {
    const [ada, bob, cleo] = [await signUp('Ada'), await signUp('Bob'), await signUp('Cleo')]
    expect((await submit(ada, { ms: 90_000 })).status).toBe(204)
    expect((await submit(bob, { ms: 20_000, hints: 1 })).status).toBe(204)
    expect((await submit(cleo, { ms: 100_000 })).status).toBe(204)
    expect((await submit(cleo, { ms: 5_000 })).status).toBe(204)
    const { players, top, you } = await board(bob)
    expect(players).toBe(3)
    expect(top.map((e) => [e.rank, e.name, e.ms, e.you])).toEqual([
      [1, 'Ada', 90_000, false],
      [2, 'Cleo', 100_000, false],
      [3, 'Bob', 20_000, true],
    ])
    expect(you?.rank).toBe(3)
  })

  it('weighs hints against corrections, and charges half the ink to apps that send none', async () => {
    const players = { Ada: { hints: 3, drops: 0 }, Bob: {}, Cleo: { drops: 1 }, Dan: { hints: 1, drops: 0 }, Eve: { drops: 0 } }
    for (const [name, over] of Object.entries(players)) await submit(await signUp(name), over)
    const { top } = await board()
    expect(top.map((e) => e.name)).toEqual(['Eve', 'Cleo', 'Dan', 'Bob', 'Ada'])
    expect(top.map((e) => e.corrected)).toEqual([false, true, false, true, false])
  })

  it('shows your own rank below the top ten', async () => {
    for (let i = 0; i < 11; i++) await submit(await signUp(`P${i}`), { ms: 10_000 + i })
    const last = await signUp('Last')
    await submit(last, { ms: 99_000 })
    const { top, you } = await board(last)
    expect(top).toHaveLength(10)
    expect(top.some((e) => e.you)).toBe(false)
    expect(you).toMatchObject({ rank: 12, name: 'Last' })
  })

  it('rejects unsolved boards, impossible times and closed days', async () => {
    const ada = await signUp('Ada')
    expect((await submit(ada, { state: { path: solved.path.slice(1) } })).status).toBe(422)
    expect((await submit(ada, { ms: 900 })).status).toBe(400)
    expect((await submit(ada, { ms: -1 })).status).toBe(400)
    expect((await submit(ada, {}, '2026-12-06')).status).toBe(422)
    expect((await submit(ada, {}, '2026-11-30')).status).toBe(422)
    expect((await submit(ada, {}, '2026-02-31')).status).toBe(422)
    expect((await board()).players).toBe(0)
  })

  it('renames a player everywhere and deletes everything about them', async () => {
    const ada = await signUp('Ada')
    await submit(ada)
    expect((await call('PATCH', 'me', ada, { name: ' Ada   L. ' })).status).toBe(200)
    expect((await call('PATCH', 'me', ada, { name: 'x' })).status).toBe(400)
    expect((await board()).top[0]?.name).toBe('Ada L.')
    expect((await call('DELETE', 'me', ada)).status).toBe(204)
    expect((await board()).players).toBe(0)
    expect((await call('GET', 'me', ada)).status).toBe(401)
    expect(await store.getPasskeys('ada')).toEqual([])
  })

  it('gives a player their results and saved progress back', async () => {
    const [ada, bob] = [await signUp('Ada'), await signUp('Bob')]
    const progress = async (cookie: string, from = '2026-12-01') =>
      (await (await call('GET', `me/progress/${from}`, cookie)).json()) as Progress
    const saved: Saved = { bestMs: { trail: { hard: 40_000 } }, picks: ['trail', 'pack'], pickedAt: noon, goals: { [day]: 2 } }
    await submit(ada, { hints: 1, drops: 2 })
    expect((await call('PUT', 'me/progress', ada, saved)).status).toBe(204)
    expect((await call('PUT', 'me/progress', ada, { ...saved, picks: ['chess'] })).status).toBe(400)
    expect((await call('GET', 'me/progress/2026-12-01')).status).toBe(401)
    expect(await progress(ada)).toEqual({
      results: [{ game: 'trail', day, ms: 60_000, hints: 1, undos: 0, drops: 2, submittedAt: noon }],
      saved,
    })
    expect((await progress(ada, '2026-12-05')).results).toEqual([])
    expect(await progress(bob)).toEqual({ results: [], saved: null })
  })

  it('keeps a result that comes too late for the leaderboard, without ranking it', async () => {
    const ada = await signUp('Ada')
    await store.putSession('ada', createHash('sha256').update('token').digest('base64url'), noon + 3e9)
    now = noon + 10 * 86_400_000
    expect((await submit(ada)).status).toBe(204)
    expect(await board(ada)).toEqual({ players: 0, top: [], you: null })
    expect(await store.getResults('ada', day)).toHaveLength(1)
  })

  it('keeps dailies solved from the calendar off the leaderboard', async () => {
    const ada = await signUp('Ada')
    expect((await submit(ada, { late: true })).status).toBe(204)
    expect((await board(ada)).players).toBe(0)
    const { results } = (await (await call('GET', 'me/progress/2026-12-01', ada)).json()) as Progress
    expect(results).toMatchObject([{ day, late: true }])
  })

  it('makes friends with an invite link, and parts them again', async () => {
    const [ada, bob, cleo] = [await signUp('Ada'), await signUp('Bob'), await signUp('Cleo')]
    const friends = async (cookie: string) => (await (await call('GET', `friends/days/${day}`, cookie)).json()) as FriendDay[]
    const { from, token } = (await (await call('POST', 'friends/invites', ada)).json()) as Invite
    const link = `friends/invites/${from}/${token}`
    expect(await (await call('GET', link)).json()).toBe('Ada')
    expect((await call('POST', link, ada)).status).toBe(400)
    expect((await call('POST', `friends/invites/${from}/guess`, bob)).status).toBe(404)
    for (const cookie of [bob, cleo, cleo]) expect((await call('POST', link, cookie)).status).toBe(204)

    await submit(ada, { ms: 90_000 })
    await submit(bob, { ms: 20_000, hints: 1 })
    await submit(cleo, { late: true })
    expect((await friends(ada)).map((f) => [f.name, f.crowns, f.results.trail?.rank, f.you])).toEqual([
      ['Ada', 1, 1, true],
      ['Bob', 0, 2, false],
      ['Cleo', 0, undefined, false],
    ])
    // Bob and Cleo don't know each other, and nobody gets a crown without a rival.
    expect((await friends(cleo)).map((f) => [f.name, f.crowns])).toEqual([
      ['Ada', 0],
      ['Cleo', 0],
    ])

    expect((await call('DELETE', 'friends/bob', ada)).status).toBe(204)
    expect(await friends(bob)).toHaveLength(1)
    expect((await call('DELETE', 'me', ada)).status).toBe(204)
    expect(await friends(cleo)).toHaveLength(1)
    expect((await call('GET', link)).status).toBe(404)
  })

  it('hands out each challenge once and only while it is fresh', async () => {
    await store.putChallenge('one', { kind: 'login' }, now + 60_000)
    await store.putChallenge('old', { kind: 'login' }, now - 1_000)
    expect(await store.takeChallenge('one', now)).toEqual({ kind: 'login' })
    expect(await store.takeChallenge('one', now)).toBeNull()
    expect(await store.takeChallenge('old', now)).toBeNull()
  })

  it('reads passkeys back unchanged', async () => {
    await signUp('Ada')
    await store.putPasskey('ada', { id: 'key-ada', publicKey: new Uint8Array([9, 8, 7]), counter: 4, transports: ['internal'] })
    expect(await store.getPasskeys('ada')).toEqual([
      { id: 'key-ada', publicKey: new Uint8Array([9, 8, 7]), counter: 4, transports: ['internal'] },
    ])
  })
})
