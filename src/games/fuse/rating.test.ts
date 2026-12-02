import { describe, expect, it } from 'vitest'
import { rateFuse } from './rating'

describe('rateFuse', () => {
  it('is the share of moves that strand a number, over all steps', () => {
    // 2 2 4: both ways to fuse the twos are on offer, and only the one towards the four reaches it.
    const cells = [2, 2, 4, 0, 0, 0, 0, 0, 0]
    const solution = [
      { from: 0, to: 1 },
      { from: 1, to: 2 },
    ]
    expect(rateFuse({ size: 3, cells, solution })).toBe(1)
  })
})
