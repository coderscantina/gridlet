import { deductionEffort } from '@/core/deduction'
import { colOf, rowOf } from '@/lib/grid'
import type { PerchBoard } from './rules'

/** Steps of deduction until every bird has its cell. */
export function ratePerch({ size, areas }: PerchBoard): number {
  const options = areas.map((area, cell) => {
    const row = rowOf(cell, size)
    const col = colOf(cell, size)
    // Cells that touch share a square of four, and no square can hold two birds.
    const squares = [row, row + 1].flatMap((r) => [col, col + 1].map((c) => 3 * size + r * (size + 1) + c))
    return [row, size + col, 2 * size + area, ...squares]
  })
  return deductionEffort(options, 3 * size, size)
}
