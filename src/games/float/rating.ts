import { deductionEffort } from '@/core/deduction'
import { EMPTY, openOptions } from './rules'

/** Steps of deduction until every cell has its digit. */
export function rateFloat({ givens }: { givens: readonly number[] }): number {
  const options = openOptions(givens)
  const groups = new Map([...new Set(options.flatMap(({ settles }) => settles))].map((id, group) => [id, group]))
  return deductionEffort(
    options.map(({ settles }) => settles.map((id) => groups.get(id)!)),
    groups.size,
    givens.filter((digit) => digit === EMPTY).length,
  )
}
