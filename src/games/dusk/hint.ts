import { nextStep } from './deduce'
import type { DuskPuzzle } from './generator'
import { EMPTY, put, type DuskState } from './rules'

/** Puts a wrong cell right, or fills the one that is easiest to see. */
export function nextHint(puzzle: DuskPuzzle, state: DuskState): DuskState | null {
  const { cells } = state
  const wrong = cells.findIndex((kind, cell) => kind !== EMPTY && kind !== puzzle.solution[cell])
  const cell = wrong >= 0 ? wrong : nextStep(puzzle, cells)?.found.keys().next().value
  return cell === undefined ? null : put(state, cell, puzzle.solution[cell]!, false)
}
