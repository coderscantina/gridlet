import { pickRated, type Quality } from '@/core/quality'
import type { Difficulty } from '@/core/types'
import { mulberry32, shuffle, type Rng } from '@/lib/random'
import { rateFloat } from './rating'
import { allCells, blockers, digits, EMPTY } from './rules'

export interface FloatPuzzle {
  /** What each cell starts with, mostly `EMPTY`. */
  givens: number[]
  solution: number[]
}

/** How many givens a board gets back after all that can go are gone. */
const spares: Record<Difficulty, number> = { easy: 6, medium: 2, hard: 0 }

function fill(rng: Rng, cells: number[]): number[] | null {
  const open = cells.indexOf(EMPTY)
  if (open < 0) return cells
  for (const digit of shuffle(rng, digits)) {
    if (blockers(cells, open, digit).length) continue
    const full = fill(rng, cells.with(open, digit))
    if (full) return full
  }
  return null
}

/** Takes away every given the board can be solved without. */
function buildFloat(seed: number, difficulty: Difficulty): FloatPuzzle {
  const rng = mulberry32(seed)
  const solution = fill(
    rng,
    allCells.map(() => EMPTY),
  )!
  let givens = solution
  const taken: number[] = []
  for (const cell of shuffle(rng, allCells)) {
    const fewer = givens.with(cell, EMPTY)
    if (rateFloat({ givens: fewer }) === Infinity) continue
    givens = fewer
    taken.push(cell)
  }
  for (const cell of shuffle(rng, taken).slice(0, spares[difficulty])) givens = givens.with(cell, solution[cell]!)
  return { givens, solution }
}

export const floatQuality: Quality<FloatPuzzle> = {
  build: buildFloat,
  rate: rateFloat,
  bands: { easy: [18, 24], medium: [34, 47], hard: [60, 110] },
  tries: 10,
}

/** Always rated, since Float came after the first dailies. */
export const generateFloat = (seed: number, difficulty: Difficulty): FloatPuzzle => pickRated(floatQuality, seed, difficulty)
