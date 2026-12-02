import { describe, expect, it } from 'vitest'
import { rateTrail } from './rating'

describe('rateTrail', () => {
  const solution = [0, 1, 2, 5, 4, 3, 6, 7, 8]
  const numbers = [1, 0, 0, 0, 0, 0, 0, 0, 2]

  it('counts how far wrong turns lead, and walls that stop them', () => {
    const board = { size: 3, solution, walls: [] as [number, number][] }
    // The line can also start down the left side, where it goes wrong later. A wall there leaves less to think about.
    const open = rateTrail({ ...board, numbers })
    expect(open).toBeGreaterThan(0)
    expect(rateTrail({ ...board, numbers, walls: [[0, 3]] })).toBeLessThan(open)
  })
})
