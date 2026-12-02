import { deductionEffort } from '@/core/deduction'
import { cellsAt, type PackBoard } from './rules'

/** Steps of deduction until every piece has its place and every cell is covered. */
export function ratePack({ size, pieces }: PackBoard): number {
  const cells = size * size
  const options = pieces.flatMap((piece, i) =>
    Array.from({ length: cells }, (_, at) => cellsAt(size, piece, at)).flatMap((covers) => (covers ? [[...covers, cells + i]] : [])),
  )
  return deductionEffort(options, cells + pieces.length, pieces.length)
}
