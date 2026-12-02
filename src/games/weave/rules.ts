import type { WeavePuzzle } from './generator'

export interface FoundWord {
  /** Index into puzzle.words. */
  word: number
  cells: number[]
}

export interface WeaveState {
  found: FoundWord[]
  /** Words whose first letter has been revealed by a hint. */
  hinted: number[]
}

/** The unfound word this path spells, if any. */
export function match(puzzle: WeavePuzzle, state: WeaveState, cells: number[]): number | null {
  const spelled = cells.map((c) => puzzle.letters[c]).join('')
  const index = puzzle.words.findIndex((w, i) => w.word === spelled && !state.found.some((f) => f.word === i))
  return index === -1 ? null : index
}

/** Every path through free cells that spells `word`. */
function placements(puzzle: WeavePuzzle, word: string, free: Set<number>): number[][] {
  const { rows, cols, letters } = puzzle
  const out: number[][] = []
  const path: number[] = []
  const walk = (cell: number) => {
    if (!free.has(cell) || path.includes(cell) || letters[cell] !== word[path.length]) return
    path.push(cell)
    if (path.length === word.length) out.push([...path])
    else {
      const r = Math.floor(cell / cols)
      const c = cell % cols
      if (r > 0) walk(cell - cols)
      if (r < rows - 1) walk(cell + cols)
      if (c > 0) walk(cell - 1)
      if (c < cols - 1) walk(cell + 1)
    }
    path.pop()
  }
  for (const cell of free) walk(cell)
  return out
}

/** Whether the words still missing can fill the letters still free, each letter used once. */
export function canFinish(puzzle: WeavePuzzle, found: FoundWord[]): boolean {
  const free = new Set(puzzle.letters.flatMap((l, cell) => (l && !found.some((f) => f.cells.includes(cell)) ? [cell] : [])))
  const missing = puzzle.words.flatMap((w, i) => (found.some((f) => f.word === i) ? [] : [w.word]))
  const options = missing.map((word) => placements(puzzle, word, free))
  const order = options.map((_, i) => i).sort((a, b) => options[a]!.length - options[b]!.length)
  const taken = new Set<number>()
  const place = (k: number): boolean => {
    if (k === order.length) return taken.size === free.size
    for (const cells of options[order[k]!]!) {
      if (cells.some((c) => taken.has(c))) continue
      cells.forEach((c) => taken.add(c))
      if (place(k + 1)) return true
      cells.forEach((c) => taken.delete(c))
    }
    return false
  }
  return place(0)
}

/**
 * Where a found word lands: the traced path when the puzzle can still be finished, otherwise
 * its intended cells when they are free, so a valid but stranding spelling never dead-ends the grid.
 */
export function settle(puzzle: WeavePuzzle, state: WeaveState, word: number, path: number[]): number[] {
  const intended = puzzle.words[word]!.cells
  if (canFinish(puzzle, [...state.found, { word, cells: path }])) return path
  const free = intended.every((c) => !state.found.some((f) => f.cells.includes(c)))
  return free ? intended : path
}

export const lettersFound = (state: WeaveState) => state.found.reduce((sum, f) => sum + f.cells.length, 0)

/** First hint on a word reveals its start, the second places it, freeing any cells a wrong guess took. */
export function nextHint(puzzle: WeavePuzzle, state: WeaveState): WeaveState | null {
  const open = puzzle.words.map((_, i) => i).filter((i) => !state.found.some((f) => f.word === i))
  if (!open.length) return null
  const free = (i: number) => puzzle.words[i]!.cells.every((c) => !state.found.some((f) => f.cells.includes(c)))
  const target = open.find((i) => state.hinted.includes(i)) ?? open.find(free) ?? open[0]!
  if (!state.hinted.includes(target)) return { ...state, hinted: [...state.hinted, target] }
  const cells = puzzle.words[target]!.cells
  return {
    ...state,
    found: [...state.found.filter((f) => !f.cells.some((c) => cells.includes(c))), { word: target, cells }],
  }
}
