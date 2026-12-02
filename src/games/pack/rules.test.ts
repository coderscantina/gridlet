import { describe, expect, it } from 'vitest'
import { cellsAt, landing, nextHint, type PackBoard, type Piece } from './rules'

const corner: Piece = [
  [0, 0],
  [1, 0],
  [1, 1],
]
const bar: Piece = [
  [0, 0],
  [0, 1],
  [0, 2],
]
const tail: Piece = [
  [0, 1],
  [1, 0],
  [1, 1],
]
const board: PackBoard = { size: 3, pieces: [corner, bar, tail] }

describe('Pack rules', () => {
  it('covers cells from the corner of the box, and never sticks out', () => {
    expect(cellsAt(3, corner, 0)).toEqual([0, 3, 4])
    expect(cellsAt(3, corner, 2)).toBeNull()
    expect(cellsAt(3, bar, 6)).toEqual([6, 7, 8])
    expect(cellsAt(3, bar, 1)).toBeNull()
  })

  it('lands on the closest free spot near the finger', () => {
    const empty = { at: [null, null, null] }
    expect(landing(board, empty, 1, 1.8, 0.3)).toBe(6)
    expect(landing(board, empty, 1, -2, 0)).toBeNull()
    // The corner takes 0, 3 and 4, so the bar only fits in the last row.
    expect(landing(board, { at: [0, null, null] }, 1, 1.4, 0)).toBe(6)
    expect(landing(board, { at: [0, null, null] }, 1, 0, 0)).toBeNull()
  })

  it('may land on cells the piece itself covers', () => {
    expect(landing(board, { at: [0, null, null] }, 0, 0, 1)).toBe(1)
  })

  it('hints the first misplaced piece and clears its way', () => {
    const puzzle = { ...board, solution: [0, 6, 1] }
    expect(nextHint(puzzle, { at: [null, 3, null] })).toEqual({ at: [0, null, null] })
    expect(nextHint(puzzle, { at: [0, 6, 1] })).toBeNull()
  })
})
