import { describe, expect, it } from 'vitest'
import { difficulties } from '@/core/types'
import { generatePerch, type PerchPuzzle } from './generator'
import { clash } from './rules'

/** Every full set of birds, row by row. */
function solve(puzzle: PerchPuzzle, birds: number[] = []): number[][] {
  if (birds.length === puzzle.size) return [birds]
  return Array.from({ length: puzzle.size }, (_, col) => birds.length * puzzle.size + col)
    .filter((cell) => !birds.some((bird) => clash(puzzle, bird, cell)))
    .flatMap((cell) => solve(puzzle, [...birds, cell]))
}

describe('generatePerch', () => {
  it('is deterministic per seed', () => {
    expect(generatePerch(5, 'hard')).toEqual(generatePerch(5, 'hard'))
  })

  it.each(difficulties)('produces a %s board with exactly one solution', (difficulty) => {
    for (let seed = 1; seed <= 8; seed++) {
      const puzzle = generatePerch(seed, difficulty)
      expect(solve(puzzle)).toEqual([puzzle.solution])
    }
  })
})
