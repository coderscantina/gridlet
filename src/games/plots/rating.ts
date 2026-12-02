import { deductionEffort } from '@/core/deduction'
import { candidatesFor, rectCells, type PlotsPuzzle } from './generator'

/** Steps of deduction until every clue has its plot and every cell is covered. */
export function ratePlots(puzzle: PlotsPuzzle): number {
  const { size, clues } = puzzle
  const cells = size * size
  const options = clues.flatMap((_, i) => candidatesFor(puzzle, i).map((rect) => [...rectCells(rect, size), cells + i]))
  return deductionEffort(options, cells + clues.length, clues.length)
}
