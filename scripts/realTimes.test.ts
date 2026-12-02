import { describe, expect, it } from 'vitest'
import { addDays } from '@/lib/dates'
import { memoryStore } from '../api/memoryStore'
import { rankCorrelation, realTimes } from './realTimes'

const days = Array.from({ length: 6 }, (_, i) => addDays('2026-12-01', i))
const rate = (day: string) => days.indexOf(day)

/** `players` results per day, each day's a minute slower than the last. One more had hints and was very quick. */
async function storeWith(players: number) {
  const store = memoryStore()
  for (const [i, day] of days.entries()) {
    const run = { game: 'trail', day, undos: 0, submittedAt: 0 } as const
    for (let p = 0; p < players; p++) await store.addResult({ ...run, playerId: `p${p}`, ms: (i + 1) * 60_000 + p, hints: 0 })
    await store.addResult({ ...run, playerId: 'hinted', ms: 1, hints: 3 })
  }
  return store
}

describe('realTimes', () => {
  it('compares ratings to the median times without hints', async () => {
    const { days: compared, correlation } = await realTimes(await storeWith(5), 'trail', days, rate)
    expect(compared[0]).toEqual({ day: days[0], rating: 0, ms: 60_002 })
    expect(correlation).toBeCloseTo(1)
  })

  it('gives no number for too few players or days', async () => {
    expect(await realTimes(await storeWith(4), 'trail', days, rate)).toEqual({ days: [], correlation: null })
    expect((await realTimes(await storeWith(5), 'trail', days.slice(0, 4), rate)).correlation).toBeNull()
  })
})

describe('rankCorrelation', () => {
  it('looks at the order only, and shares ranks between equal values', () => {
    expect(rankCorrelation([1, 2, 3], [9, 4, 1])).toBeCloseTo(-1)
    expect(rankCorrelation([1, 2, 2, 3], [1, 5, 6, 100])).toBeCloseTo(0.949)
  })
})
