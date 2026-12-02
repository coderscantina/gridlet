import { directions } from '@/lib/grid'
import type { FusePuzzle } from './generator'
import { countPieces, fused, isTile, target, type Move } from './rules'

/** Legal moves only, down to a single tile. */
export function verifyFuse(puzzle: FusePuzzle, state: { moves?: unknown }): boolean {
  // Every move removes one piece, so a full solution has exactly this many.
  if (!Array.isArray(state.moves) || state.moves.length !== countPieces(puzzle.cells) - 1) return false
  const cells = [...puzzle.cells]
  for (const move of state.moves as (Partial<Move> | null)[]) {
    const { from, to } = move ?? {}
    if (!Number.isSafeInteger(from) || !directions.some((dir) => to !== undefined && target(puzzle.size, cells, from!, dir) === to))
      return false
    cells[to!] = fused(cells[from!]!, cells[to!]!)
    cells[from!] = 0
  }
  return isTile(cells.find((v) => v !== 0)!)
}
