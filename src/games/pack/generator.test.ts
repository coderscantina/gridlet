import { describe, expect, it } from 'vitest'
import { difficulties } from '@/core/types'
import { generatePack, searchPack } from './generator'
import { owners } from './rules'

describe('generatePack', () => {
  it('is deterministic per seed', () => {
    expect(generatePack(5, 'hard')).toEqual(generatePack(5, 'hard'))
  })

  it.each(difficulties)('cuts a %s board into pieces that fit in exactly one way', (difficulty) => {
    for (let seed = 1; seed <= 8; seed++) {
      const puzzle = generatePack(seed, difficulty)
      expect(owners(puzzle, { at: puzzle.solution })).not.toContain(null)
      const solutions: number[][] = []
      searchPack(puzzle, (at) => solutions.push(at) >= 2)
      expect(solutions).toEqual([puzzle.solution])
    }
  })
})
