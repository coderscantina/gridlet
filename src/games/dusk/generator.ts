import { pickRated, type Quality } from '@/core/quality'
import type { Difficulty } from '@/core/types'
import { mulberry32, randInt, shuffle, type Rng } from '@/lib/random'
import { rateDusk } from './rating'
import { conflictsIn, EMPTY, fillings, SIZE, type DuskClues, type Sign } from './rules'

export interface DuskPuzzle extends DuskClues {
  solution: number[]
}

/** How many signs a board starts out with, and how many givens it gets back in the end. */
const plans: Record<Difficulty, { signs: readonly [min: number, max: number]; spare: number }> = {
  easy: { signs: [7, 10], spare: 4 },
  medium: { signs: [8, 12], spare: 1 },
  hard: { signs: [10, 14], spare: 0 },
}

/** A full board without signs, row by row. */
function fill(rng: Rng, rows: readonly (readonly number[])[] = []): number[] | null {
  const cells = rows.flat()
  if (conflictsIn({ givens: [], signs: [] }, [...cells, ...Array<number>(SIZE * SIZE - cells.length).fill(EMPTY)]).length) return null
  if (rows.length === SIZE) return cells
  for (const row of shuffle(rng, fillings)) {
    const full = fill(rng, [...rows, row])
    if (full) return full
  }
  return null
}

function signsOf(solution: number[]): Sign[] {
  return solution.flatMap((kind, a) =>
    [...(a % SIZE < SIZE - 1 ? [a + 1] : []), ...(a + SIZE < solution.length ? [a + SIZE] : [])].map((b) => ({
      a,
      b,
      same: kind === solution[b],
    })),
  )
}

/** Takes away every given the board can be solved without. */
function buildDusk(seed: number, difficulty: Difficulty): DuskPuzzle {
  const rng = mulberry32(seed)
  const { signs: range, spare } = plans[difficulty]
  const solution = fill(rng)!
  const signs = shuffle(rng, signsOf(solution)).slice(0, randInt(rng, ...range))
  let givens = solution
  const taken: number[] = []
  for (const cell of shuffle(
    rng,
    solution.map((_, i) => i),
  )) {
    const fewer = givens.with(cell, EMPTY)
    if (rateDusk({ givens: fewer, signs }) === Infinity) continue
    givens = fewer
    taken.push(cell)
  }
  for (const cell of shuffle(rng, taken).slice(0, spare)) givens = givens.with(cell, solution[cell]!)
  return { givens, signs: signs.filter(({ a, b }) => givens[a] === EMPTY || givens[b] === EMPTY), solution }
}

export const duskQuality: Quality<DuskPuzzle> = {
  build: buildDusk,
  rate: rateDusk,
  bands: { easy: [7, 12], medium: [18, 28], hard: [38, 60] },
  tries: 12,
}

/** Always rated, since Dusk came after the first dailies. */
export const generateDusk = (seed: number, difficulty: Difficulty): DuskPuzzle => pickRated(duskQuality, seed, difficulty)
