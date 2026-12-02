import { describe, expect, it } from 'vitest'
import { adjacency, type TrailPuzzle } from './generator'
import { finish, follow, steer } from './routing'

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

describe('follow', () => {
  it('goes back one cell at a time', () => {
    expect(follow(puzzle, adj, [0, 1, 2, 5, 4], 5)).toEqual([0, 1, 2, 5])
  })

  it('keeps the line when the finger crosses it elsewhere', () => {
    expect(follow(puzzle, adj, [0, 1, 2, 5, 4], 1)).toBeNull()
  })

  it('catches up with a finger it can reach straight', () => {
    expect(follow(puzzle, adj, [0, 1, 2], 4)).toEqual([0, 1, 2, 5, 4])
  })

  it('waits when the only way leads around the line', () => {
    const open: TrailPuzzle = { ...puzzle, numbers: [0, 1, 0, 0, 0, 0, 0, 0, 0] }
    expect(follow(open, adj, [1, 4, 5], 3)).toBeNull()
  })
})

describe('finish', () => {
  it('takes the last number when it is the only cell left', () => {
    expect(finish(puzzle, adj, [0, 1, 2, 5, 4, 3, 6, 7])).toEqual([0, 1, 2, 5, 4, 3, 6, 7, 8])
  })

  it('leaves the line alone when another cell is missing or the last number is out of reach', () => {
    expect(finish(puzzle, adj, [0, 1, 4, 3, 6, 7])).toBeNull()
    expect(finish(puzzle, adj, [2, 1, 0, 3, 6, 7, 4, 5].reverse())).toBeNull()
  })
})
