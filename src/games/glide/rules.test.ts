import { describe, expect, it } from 'vitest'
import { nextHint, replay, shortest, slide } from './rules'

// o . . #
// . . . .
// . # . .
// * . . *
const board = { size: 4, walls: [3, 9], stars: [12, 15], start: 0, limit: 3 }

describe('Glide rules', () => {
  it('slides until a wall or the edge stops it', () => {
    expect(slide(board, 0, 'right')).toEqual([1, 2])
    expect(slide(board, 1, 'down')).toEqual([5])
    expect(slide(board, 0, 'up')).toEqual([])
  })

  it('collects the stars it passes', () => {
    expect(replay(board, ['down', 'right'])).toEqual({ puck: 15, collected: new Set([12, 15]) })
  })

  it('finds the shortest way, or that there is none', () => {
    expect(shortest(board, 0, new Set())).toEqual(['down', 'right'])
    expect(shortest({ ...board, walls: [1, 4] }, 0, new Set())).toBeNull()
  })

  it('steps back over moves that leave too few, then hints the next one', () => {
    expect(nextHint(board, { moves: ['down'] })).toEqual({ moves: ['down', 'right'] })
    expect(nextHint(board, { moves: ['right', 'left', 'right'] })).toEqual({ moves: ['down'] })
  })
})
