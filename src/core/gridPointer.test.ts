import { describe, expect, it } from 'vitest'
import { cellsAlong } from './gridPointer'

// 0 1 2
// 3 4 5
// 6 7 8
describe('cellsAlong', () => {
  it('lists every cell of a straight swipe', () => {
    expect(cellsAlong({ x: 0.5, y: 0.5 }, { x: 2.5, y: 0.5 }, 3)).toEqual([1, 2])
  })

  it('steps through an edge neighbour on a diagonal, never a corner jump', () => {
    expect(cellsAlong({ x: 0.5, y: 0.4 }, { x: 2.5, y: 2.6 }, 3)).toEqual([1, 4, 7, 8])
  })

  it('returns nothing while the pointer stays in its cell', () => {
    expect(cellsAlong({ x: 1.2, y: 1.2 }, { x: 1.8, y: 1.7 }, 3)).toEqual([])
  })
})
