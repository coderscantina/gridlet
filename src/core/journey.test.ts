import { describe, expect, it } from 'vitest'
import { addDays } from '@/lib/dates'
import { featsOf, masteryOf } from './journey'
import type { DailyResult } from './progress'

const clean: DailyResult = { ms: 60_000, hints: 0, undos: 0, drops: 0, finishedAt: 0 }
const helped: DailyResult = { ...clean, hints: 1 }
/** Starts on a Monday. Friday to Sunday are hard. */
const monday = '2026-12-07'
const daily = (count: number, result: DailyResult) =>
  Object.fromEntries(Array.from({ length: count }, (_, i) => [addDays(monday, i), result]))

describe('masteryOf', () => {
  it('asks for the ranks in order', () => {
    expect(masteryOf({})).toEqual({ level: 0, rank: null, next: { key: 'first', have: 0, need: 1 } })
    expect(masteryOf(daily(9, clean))).toMatchObject({ level: 1, next: { key: 'regular', have: 9 } })
    expect(masteryOf(daily(10, helped))).toMatchObject({ level: 2, rank: 'regular', next: { key: 'clean', have: 0 } })
    expect(masteryOf(daily(10, clean))).toMatchObject({ level: 3, next: { key: 'tough', have: 3 } })
    expect(masteryOf(daily(70, clean))).toMatchObject({ level: 5, rank: 'master', next: null })
  })
})

describe('featsOf', () => {
  const have = (days: [string, DailyResult[]][], bestStreak = 0) =>
    Object.fromEntries(
      featsOf({ days: new Map(days), games: 7, isFull: (day) => (new Map(days).get(day)?.length ?? 0) >= 2, bestStreak }).map((f) => [
        f.key,
        f.have,
      ]),
    )

  it('tells clean boards, clean days and hard ones apart', () => {
    expect(have([[monday, [clean, clean, helped]]])).toMatchObject({ flawless: 2, hard: 0, cleanDay: 0, everyGame: 3, month: 1 })
    expect(have([['2026-12-11', [clean, clean, clean]]], 4)).toMatchObject({ hard: 3, cleanDay: 3, streak: 4 })
  })

  it('shows the month that is closest to being full', () => {
    const full = (day: string): [string, DailyResult[]] => [day, [helped, helped]]
    const feats = featsOf({
      days: new Map([full('2027-01-01'), full('2027-02-01'), full('2027-02-02'), ['2027-02-03', [helped]]]),
      games: 7,
      isFull: (day) => day !== '2027-02-03',
      bestStreak: 0,
    })
    expect(feats.find((f) => f.key === 'month')).toEqual({ key: 'month', have: 2, need: 28 })
  })
})
