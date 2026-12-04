import { describe, expect, it } from 'vitest'
import { difficulties } from '@/core/types'
import { generateFloat } from './generator'
import { blockers, digits, EMPTY } from './rules'

/** Every full board that keeps to the rules, cell by cell. */
function solve(cells: number[]): number[][] {
  const open = cells.indexOf(EMPTY)
  if (open < 0) return [cells]
  return digits.filter((digit) => !blockers(cells, open, digit).length).flatMap((digit) => solve(cells.with(open, digit)))
}

describe('generateFloat', () => {
  it('is deterministic per seed', () => {
    expect(generateFloat(5, 'hard')).toEqual(generateFloat(5, 'hard'))
  })

  it.each(difficulties)('produces a %s board with exactly one solution', (difficulty) => {
    for (let seed = 1; seed <= 8; seed++) {
      const { givens, solution } = generateFloat(seed, difficulty)
      expect(solve(givens)).toEqual([solution])
    }
  })
})
