import { isIntList } from '@/lib/ints'
import { overlaps, type PlotsPuzzle, type Rect } from './generator'
import { isValid } from './rules'

/** Rects that each fit their one clue, don't overlap and cover the whole grid. */
export function verifyPlots(puzzle: PlotsPuzzle, state: { rects?: unknown }): boolean {
  if (!Array.isArray(state.rects) || state.rects.length !== puzzle.clues.length) return false
  const rects = state.rects as (Partial<Rect> | null)[]
  const inside = (rect: Partial<Rect> | null): rect is Rect => {
    const sides = [rect?.r, rect?.c, rect?.h, rect?.w]
    if (!isIntList(sides)) return false
    const [r, c, h, w] = sides as [number, number, number, number]
    return r >= 0 && c >= 0 && h > 0 && w > 0 && r + h <= puzzle.size && c + w <= puzzle.size
  }
  return (
    rects.every(inside) &&
    rects.every((rect, i) => isValid(puzzle, rect) && !rects.slice(0, i).some((other) => overlaps(rect, other))) &&
    rects.reduce((sum, { h, w }) => sum + h * w, 0) === puzzle.size ** 2
  )
}
