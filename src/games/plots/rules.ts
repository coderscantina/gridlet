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
