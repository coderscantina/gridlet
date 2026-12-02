import { isAdjacent } from '@/lib/grid'
import { isIntList } from '@/lib/ints'
import type { WeavePuzzle } from './generator'
import type { FoundWord } from './rules'

/** Every word found once, each spelled along neighbouring cells, and no cell used twice. */
export function verifyWeave(puzzle: WeavePuzzle, state: { found?: unknown }): boolean {
  if (!Array.isArray(state.found) || state.found.length !== puzzle.words.length) return false
  const found = state.found as (Partial<FoundWord> | null)[]
  const spelled = (f: Partial<FoundWord> | null): f is FoundWord =>
    isIntList(f?.cells) &&
    f.cells.map((cell) => puzzle.letters[cell]).join('') === puzzle.words[f.word!]?.word &&
    f.cells.every((cell, i) => puzzle.letters[cell] && (i === 0 || isAdjacent(puzzle.cols, f.cells![i - 1]!, cell)))
  if (!found.every(spelled)) return false
  const cells = found.flatMap((f) => f.cells)
  return new Set(found.map((f) => f.word)).size === found.length && new Set(cells).size === cells.length
}
