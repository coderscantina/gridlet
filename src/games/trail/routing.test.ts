import { describe, expect, it } from 'vitest'
import { adjacency, type TrailPuzzle } from './generator'
import { rejoin, steer } from './routing'

// 0 1 2
// 3 4 5
// 6 7 8
const puzzle: TrailPuzzle = { size: 3, numbers: [1, 0, 0, 0, 0, 0, 0, 2, 3], walls: [], solution: [] }
const adj = adjacency(puzzle)
const at = (cell: number) => ({ x: (cell % 3) + 0.5, y: Math.floor(cell / 3) + 0.5 })

describe('steer', () => {
  it('routes around the line to reach a free cell', () => {
    expect(steer(puzzle, adj, [0, 1, 4], 2, at(2))).toEqual([0, 1, 4, 5, 2])
  })

  it('stays put over its own cells', () => {
    expect(steer(puzzle, adj, [0, 1, 2, 5], 1, at(1))).toBeNull()
  })

  it('passes checkpoints in order on the way', () => {
    expect(steer(puzzle, adj, [0, 3], 8, at(8))).toEqual([0, 3, 6, 7, 8])
  })

  it('stays put instead of skipping a checkpoint or snaking a long detour', () => {
    const early: TrailPuzzle = { ...puzzle, numbers: [1, 0, 3, 0, 0, 0, 2, 0, 0] }
    expect(steer(early, adjacency(early), [0, 1], 2, at(2))).toBeNull()
  })
})

describe('rejoin', () => {
  it('catches up when the finger only clipped the line', () => {
    expect(rejoin(puzzle, adj, [0, 1, 2, 5], 4)).toEqual([0, 1, 2, 5, 4])
    expect(rejoin(puzzle, adj, [0, 1, 4], 2)).toEqual([0, 1, 4, 5, 2])
  })

  it('waits when the finger comes out far from the head', () => {
    expect(rejoin(puzzle, adj, [0, 1, 2, 5], 6)).toBeNull()
  })
})
