import { describe, expect, it } from 'vitest'
import { difficulties } from '@/core/types'
import { generatePlots, searchPlots, type Rect } from './generator'

describe('generatePlots', () => {
  it('is deterministic per seed', () => {
    expect(generatePlots(7, 'hard')).toEqual(generatePlots(7, 'hard'))
  })

  it.each(difficulties)('produces a unique, fully covering %s puzzle', (difficulty) => {
    for (let seed = 1; seed <= 8; seed++) {
      const puzzle = generatePlots(seed, difficulty)
      const area = puzzle.solution.reduce((sum, r) => sum + r.h * r.w, 0)
      expect(area).toBe(puzzle.size ** 2)
      const solutions: Rect[][] = []
      searchPlots(puzzle, (rects) => solutions.push(rects) >= 2)
      expect(solutions).toEqual([puzzle.solution])
    }
  })
})
