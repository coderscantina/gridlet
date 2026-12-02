import { describe, expect, it } from 'vitest'
import { difficulties } from '@/core/types'
import { generateGlide } from './generator'
import { replay, shortest } from './rules'

describe('generateGlide', () => {
  it('is deterministic per seed', () => {
    expect(generateGlide(5, 'hard')).toEqual(generateGlide(5, 'hard'))
  })

  it.each(difficulties)('ships a %s board that can be solved within the limit', (difficulty) => {
    for (let seed = 1; seed <= 12; seed++) {
      const puzzle = generateGlide(seed, difficulty)
      const moves = shortest(puzzle, puzzle.start, new Set())!
      expect(moves.length).toBeLessThan(puzzle.limit)
      expect(replay(puzzle, moves).collected.size).toBe(puzzle.stars.length)
    }
  })
})
