import { describe, expect, it } from 'vitest'
import { difficulties } from '@/core/types'
import { generateTrail, searchTrail } from './generator'

describe('generateTrail', () => {
  it('is deterministic per seed', () => {
    expect(generateTrail(42, 'medium')).toEqual(generateTrail(42, 'medium'))
  })

  it.each(difficulties)('produces a unique, valid %s puzzle', (difficulty) => {
    for (let seed = 1; seed <= 8; seed++) {
      const puzzle = generateTrail(seed, difficulty)
      const solutions: number[][] = []
      const finished = searchTrail(puzzle, (path) => solutions.push(path) >= 2)
      expect(finished).toBe(true)
      expect(solutions).toEqual([puzzle.solution])
    }
  })
})
