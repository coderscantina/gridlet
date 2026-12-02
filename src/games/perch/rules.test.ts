import { describe, expect, it } from 'vitest'
import { clash, nextHint, perch } from './rules'

// a a b b
// a c b b
// c c c d
// c d d d
const board = { size: 4, areas: [0, 0, 1, 1, 0, 2, 1, 1, 2, 2, 2, 3, 2, 3, 3, 3], solution: [1, 7, 8, 14] }

describe('Perch rules', () => {
  it('keeps birds apart by row, column, area and touch', () => {
    expect(clash(board, 0, 3)).toBe(true)
    expect(clash(board, 0, 12)).toBe(true)
    expect(clash(board, 8, 5)).toBe(true)
    expect(clash(board, 4, 1)).toBe(true)
    expect(clash(board, 1, 7)).toBe(false)
    expect(clash(board, 1, 1)).toBe(false)
  })

  it('drops the birds and the cross in the way of a new one', () => {
    expect(perch(board, { birds: [0, 7], marks: [1, 2] }, 1)).toEqual({ birds: [7, 1], marks: [2] })
  })

  it('hints the area with the fewest cells left, and replaces a wrong bird', () => {
    expect(nextHint(board, { birds: [1, 7], marks: [] })).toEqual({ birds: [1, 7, 14], marks: [] })
    expect(nextHint(board, { birds: [1, 7, 8, 14], marks: [] })).toBeNull()
    expect(nextHint(board, { birds: [0, 7, 14], marks: [] })!.birds).not.toContain(0)
  })
})
