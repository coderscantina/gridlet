import { isIntList } from '@/lib/ints'
import type { DuskPuzzle } from './generator'

/** There is only one solution, and the generator knows it. */
export const verifyDusk = ({ solution }: DuskPuzzle, { cells }: { cells?: unknown }): boolean =>
  isIntList(cells) && cells.length === solution.length && cells.every((kind, cell) => kind === solution[cell])
