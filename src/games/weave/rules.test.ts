import { describe, expect, it } from 'vitest'
import type { WeavePuzzle } from './generator'
import { canFinish, extend, match, read } from './rules'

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

describe('match', () => {
  it('accepts a word where the others still fit', () => {
    expect(match(puzzle, empty, [0, 1, 2])).toBe(0)
  })

  it('counts the right word on letters another word needs as a miss', () => {
    expect(canFinish(puzzle, [{ word: 0, cells: [4, 1, 2] }])).toBe(false)
    expect(match(puzzle, empty, [4, 1, 2])).toBeNull()
    expect(read(puzzle, empty, [4, 1, 2], null)).toBeNull()
  })

  it('accepts any place once the grid is stuck anyway', () => {
    expect(match(puzzle, { found: [{ word: 0, cells: [4, 1, 2] }], hinted: [] }, [3, 0, 5])).toBe(1)
  })
})

describe('extend', () => {
  it('goes back one cell at a time and ignores the trace anywhere else', () => {
    expect(extend(puzzle, empty, [0, 1, 4], 1)).toEqual([0, 1])
    expect(extend(puzzle, empty, [0, 1, 4, 3], 0)).toBeNull()
  })

  it('goes around a taken corner the finger cut over, unless both ways are open', () => {
    const found = { found: [{ word: 0, cells: [1] }], hinted: [] }
    expect(extend(puzzle, found, [0], 4)).toEqual([0, 3, 4])
    expect(extend(puzzle, empty, [0], 4)).toBeNull()
  })
})

describe('read', () => {
  it('accepts a word whose last letter was only grazed', () => {
    expect(read(puzzle, empty, [0, 1], 2)).toEqual({ word: 0, cells: [0, 1, 2] })
    expect(read(puzzle, empty, [0, 1], null)).toBeNull()
  })

  it('accepts a word the finger ran one letter past', () => {
    expect(read(puzzle, empty, [0, 1, 2, 5], null)).toEqual({ word: 0, cells: [0, 1, 2] })
  })

  it('accepts a turn cut through the wrong corner', () => {
    // D O    DOG turns at O, the finger went through X.
    // X G
    const square: WeavePuzzle = {
      rows: 2,
      cols: 2,
      theme: 'test',
      letters: ['D', 'O', 'X', 'G'],
      words: [{ word: 'DOG', cells: [0, 1, 3] }],
    }
    expect(read(square, empty, [0, 2, 3], null)).toEqual({ word: 0, cells: [0, 1, 3] })
  })

  it('finds nothing in letters that are no word', () => {
    expect(read(puzzle, empty, [0, 3, 4], null)).toBeNull()
  })
})
