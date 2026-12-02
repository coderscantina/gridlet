import { describe, expect, it } from 'vitest'
import { addDays } from '@/lib/dates'
import { streakOf } from './streak'

const first = '2026-12-01'
const run = (days: number, from = first) => Array.from({ length: days }, (_, i) => addDays(from, i))

describe('streakOf', () => {
  it('counts days in a row and waits for today', () => {
    expect(streakOf([], first)).toMatchObject({ count: 0, freezes: 1, frozen: false })
    expect(streakOf(run(3), '2026-12-04')).toMatchObject({ count: 3, max: 3, frozen: false })
  })

  it('covers a missed day with a freeze, then breaks', () => {
    expect(streakOf(run(3), '2026-12-05')).toMatchObject({ count: 3, freezes: 1, frozen: true, covered: ['2026-12-04'] })
    expect(streakOf(run(3), '2026-12-06')).toMatchObject({ count: 0, max: 3, freezes: 1, frozen: false, covered: [] })
    const [again, lost] = ['2026-12-05', '2026-12-07']
    expect(streakOf([...run(3), again], again)).toMatchObject({ count: 4, freezes: 0, covered: ['2026-12-04'] })
    expect(streakOf([...run(3), again, lost], lost)).toMatchObject({ count: 1, max: 4 })
  })

  it('earns a freeze every seven days, up to two', () => {
    expect(streakOf(run(6), '2026-12-06').earnedOn).toBeUndefined()
    expect(streakOf(run(7), '2026-12-07')).toMatchObject({ freezes: 2, earnedOn: '2026-12-07' })
    expect(streakOf(run(21), '2026-12-21')).toMatchObject({ freezes: 2, earnedOn: '2026-12-07' })
  })

  it('comes out the same whatever order the days arrive in', () => {
    const days = [...run(9), ...run(4, '2026-12-11')]
    expect(streakOf([...days].reverse(), '2026-12-14')).toEqual(streakOf([...days, ...days], '2026-12-14'))
  })
})
