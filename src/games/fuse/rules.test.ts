import { describe, expect, it } from 'vitest'
import { countsWork, replay, solve, target } from './rules'

//  2  2  4
// ×2  8  4
//  1  .  .
const cells = [2, 2, 4, -2, 8, 4, 1, 0, 0]

describe('Fuse rules', () => {
  it('moves one step onto an equal tile or a multiplier, nothing else', () => {
    expect(target(3, cells, 0, 'right')).toBe(1)
    expect(target(3, cells, 0, 'down')).toBe(3)
    expect(target(3, cells, 2, 'down')).toBe(5)
    expect(target(3, cells, 1, 'right')).toBeNull()
    expect(target(3, cells, 6, 'right')).toBeNull()
    expect(target(3, cells, 3, 'up')).toBeNull()
  })

  it('adds equal tiles, multiplies on a multiplier, and keeps the mover identity', () => {
    const board = replay(cells, [
      { from: 0, to: 1 },
      { from: 6, to: 3 },
    ])
    expect(board.cells).toEqual([0, 4, 4, 2, 8, 4, 0, 0, 0])
    expect(board.ids[1]).toBe(0)
    expect(board.ids[3]).toBe(6)
  })

  it('rejects counts that cannot fuse into one tile', () => {
    expect(countsWork([2, 2, 4])).toBe(true)
    expect(countsWork([2, 4])).toBe(false)
    expect(countsWork([2, 4, -2])).toBe(true)
  })

  it('proves a dead end and solves a live board', () => {
    expect(solve(2, [2, 4, 8, 2]).status).toBe('dead')
    expect(solve(2, [2, 2, 0, -2])).toEqual({
      status: 'solvable',
      moves: [
        { from: 0, to: 1 },
        { from: 1, to: 3 },
      ],
    })
  })
})
