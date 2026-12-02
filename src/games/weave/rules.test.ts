import { describe, expect, it } from 'vitest'
import type { WeavePuzzle } from './generator'
import { canFinish, settle } from './rules'

// C A T     CAT can also be traced 4-1-2, which strands A C T below.
// A C T
const puzzle: WeavePuzzle = {
  rows: 2,
  cols: 3,
  theme: 'test',
  letters: ['C', 'A', 'T', 'A', 'C', 'T'],
  words: [
    { word: 'CAT', cells: [0, 1, 2] },
    { word: 'ACT', cells: [3, 4, 5] },
  ],
}
const empty = { found: [], hinted: [] }

describe('settle', () => {
  it('keeps the traced path when the puzzle can still be finished', () => {
    expect(settle(puzzle, empty, 0, [0, 1, 2])).toEqual([0, 1, 2])
  })

  it('snaps to the intended cells when the traced path would strand other words', () => {
    expect(canFinish(puzzle, [{ word: 0, cells: [4, 1, 2] }])).toBe(false)
    expect(settle(puzzle, empty, 0, [4, 1, 2])).toEqual([0, 1, 2])
  })
})
