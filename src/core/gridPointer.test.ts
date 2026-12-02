import { describe, expect, it } from 'vitest'
import { advance, cellsAlong, type Track } from './gridPointer'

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

describe('advance', () => {
  /** Reports the cells entered by a drag from the middle of cell 0 through these points. */
  const drag = (...points: [x: number, y: number, settled: boolean][]) => {
    const track: Track = { x: 0.5, y: 0.5, last: 0, held: null }
    return points.map(([x, y, settled]) => advance(track, { x, y, settled, cell: Math.floor(y) * 3 + Math.floor(x) }, 3))
  }

  it('holds a grazed cell back until the finger settles there', () => {
    expect(drag([2.1, 0.5, false], [2.1, 0.6, false], [2.3, 0.5, true])).toEqual([[1], [], [2]])
  })

  it('keeps the corner cell of a rounded corner', () => {
    expect(drag([1.1, 0.8, false], [1.3, 1.4, true])).toEqual([[], [1, 4]])
  })

  it('drops a grazed cell when the finger turns back', () => {
    expect(drag([1.1, 0.5, false], [0.6, 0.5, true], [0.5, 1.5, true])).toEqual([[], [], [3]])
  })
})
