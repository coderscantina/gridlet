import { colOf, rowOf } from '@/lib/grid'
import { contains, overlaps, sameRect, shapeOf, type Clue, type PlotsPuzzle, type Rect } from './generator'

export interface PlotsState {
  rects: Rect[]
}

/** The clue a rect claims, or null when it holds none or several. */
export function clueOf(puzzle: PlotsPuzzle, rect: Rect): number | null {
  const inside = puzzle.clues.flatMap((clue, i) => (contains(rect, clue.cell, puzzle.size) ? [i] : []))
  return inside.length === 1 ? inside[0]! : null
}

export function fits(clue: Clue, rect: Rect) {
  return clue.area === rect.h * rect.w && (!clue.shape || clue.shape === shapeOf(rect))
}

export function isValid(puzzle: PlotsPuzzle, rect: Rect) {
  const i = clueOf(puzzle, rect)
  return i !== null && fits(puzzle.clues[i]!, rect)
}

/** The rect with cells `a` and `b` in opposite corners. */
export const rectBetween = (a: number, b: number, size: number): Rect => ({
  r: Math.min(rowOf(a, size), rowOf(b, size)),
  c: Math.min(colOf(a, size), colOf(b, size)),
  h: Math.abs(rowOf(a, size) - rowOf(b, size)) + 1,
  w: Math.abs(colOf(a, size) - colOf(b, size)) + 1,
})

/**
 * How far a rect dragged from `anchor` towards `to` gets without overlapping `blockers`: the cell
 * closest to `to`, and the larger rect when two are equally close. Stays on `anchor` when boxed in.
 */
export function reach(anchor: number, to: number, blockers: Rect[], size: number): number {
  const { r, c, h, w } = rectBetween(anchor, to, size)
  let best = { cell: anchor, gap: Infinity, area: 0 }
  for (let row = r; row < r + h; row++) {
    for (let col = c; col < c + w; col++) {
      const cell = row * size + col
      const rect = rectBetween(anchor, cell, size)
      const gap = Math.abs(row - rowOf(to, size)) + Math.abs(col - colOf(to, size))
      const area = rect.h * rect.w
      if (gap > best.gap || (gap === best.gap && area <= best.area)) continue
      if (!blockers.some((b) => overlaps(b, rect))) best = { cell, gap, area }
    }
  }
  return best.cell
}

/** Adds a rect, dropping any it overlaps. */
export const place = (state: PlotsState, rect: Rect): PlotsState => ({
  rects: [...state.rects.filter((r) => !overlaps(r, rect)), rect],
})

export function coveredValid(puzzle: PlotsPuzzle, state: PlotsState) {
  return state.rects.filter((r) => isValid(puzzle, r)).reduce((sum, r) => sum + r.h * r.w, 0)
}

export function nextHint(puzzle: PlotsPuzzle, state: PlotsState): PlotsState | null {
  const missing = puzzle.solution.find((target) => !state.rects.some((r) => sameRect(r, target)))
  return missing ? place(state, missing) : null
}
