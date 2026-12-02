import { isIntList } from '@/lib/ints'
import type { PackPuzzle } from './generator'
import { cellsAt } from './rules'

/** Every piece on the board, every cell covered once. */
export function verifyPack({ size, pieces }: PackPuzzle, { at }: { at?: unknown }): boolean {
  if (!isIntList(at) || at.length !== pieces.length) return false
  // The pieces have as many cells as the board, so covering all of it leaves no overlaps.
  return new Set(at.flatMap((spot, i) => cellsAt(size, pieces[i]!, spot) ?? [])).size === size * size
}
