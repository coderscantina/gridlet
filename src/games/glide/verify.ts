import { directions, type Direction } from '@/lib/grid'
import type { GlidePuzzle } from './generator'
import { replay } from './rules'

/** Within the move limit, and every star collected. */
export function verifyGlide(puzzle: GlidePuzzle, { moves }: { moves?: unknown }): boolean {
  if (!Array.isArray(moves) || moves.length > puzzle.limit || !moves.every((dir) => directions.includes(dir))) return false
  return replay(puzzle, moves as Direction[]).collected.size === puzzle.stars.length
}
