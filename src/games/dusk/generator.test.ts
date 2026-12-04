import { describe, expect, it } from 'vitest'
import { difficulties } from '@/core/types'
import { generateDusk, type DuskPuzzle } from './generator'
import { conflictsIn, EMPTY, MOON, SUN } from './rules'

/** Every full board that keeps to the rules, cell by cell. */
function solve(puzzle: DuskPuzzle, cells = puzzle.givens): number[][] {
  if (conflictsIn(puzzle, cells).length) return []
  const open = cells.indexOf(EMPTY)
  return open < 0 ? [cells] : [SUN, MOON].flatMap((kind) => solve(puzzle, cells.with(open, kind)))
}

describe('generateDusk', () => {
  it('is deterministic per seed', () => {
    expect(generateDusk(5, 'hard')).toEqual(generateDusk(5, 'hard'))
  })

  it.each(difficulties)('produces a %s board with exactly one solution', (difficulty) => {
    for (let seed = 1; seed <= 8; seed++) {
      const puzzle = generateDusk(seed, difficulty)
      expect(solve(puzzle)).toEqual([puzzle.solution])
    }
  })
})
