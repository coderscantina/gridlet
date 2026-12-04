import { isIntList } from '@/lib/ints'
import type { FloatPuzzle } from './generator'

/** There is only one solution, and the generator knows it. */
export const verifyFloat = ({ solution }: FloatPuzzle, { cells }: { cells?: unknown }): boolean =>
  isIntList(cells) && cells.length === solution.length && cells.every((digit, cell) => digit === solution[cell])
