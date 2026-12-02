import { describe, expect, it } from 'vitest'
import { rateGlide } from './rating'

describe('rateGlide', () => {
  const start = { size: 4, start: 0 }

  it('is the number of moves when the closest star is always right', () => {
    expect(rateGlide({ ...start, walls: [], stars: [3, 15], limit: 3 })).toBe(2)
  })

  it('adds stars that are a trap, and the detour of taking them when there are no moves to spare for it', () => {
    // Right, down, left takes both stars. The closest one is straight down, but then it takes four moves.
    const board = { ...start, walls: [2], stars: [5, 12] }
    expect(rateGlide({ ...board, limit: 4 })).toBe(3 + 1)
    expect(rateGlide({ ...board, limit: 3 })).toBe(3 + 1 + 1)
  })
})
