import { mulberry32, pick, shuffle, type Rng } from '@/lib/random'
import { isRated, pickRated, type Quality } from '@/core/quality'
import type { Difficulty } from '@/core/types'
import { ratePlots } from './rating'

export type Shape = 'square' | 'wide' | 'tall'

export interface Rect {
  r: number
  c: number
  h: number
  w: number
}

export interface Clue {
  cell: number
  area: number
  /** Shown to the player only when needed for a unique solution, or always on easy. */
  shape: Shape | null
}

export interface PlotsPuzzle {
  size: number
  clues: Clue[]
  /** Solution rect per clue, same order as `clues`. */
  solution: Rect[]
}

const levels: Record<Difficulty, { size: number; maxArea: number; showShapes: number }> = {
  easy: { size: 5, maxArea: 6, showShapes: 1 },
  medium: { size: 6, maxArea: 8, showShapes: 0.35 },
  hard: { size: 7, maxArea: 10, showShapes: 0 },
}

export const shapeOf = ({ h, w }: Rect): Shape => (h === w ? 'square' : w > h ? 'wide' : 'tall')

export const rectCells = ({ r, c, h, w }: Rect, size: number): number[] =>
  Array.from({ length: h * w }, (_, i) => (r + Math.floor(i / w)) * size + c + (i % w))

export const contains = ({ r, c, h, w }: Rect, cell: number, size: number) => {
  const cr = Math.floor(cell / size)
  const cc = cell % size
  return cr >= r && cr < r + h && cc >= c && cc < c + w
}

export const overlaps = (a: Rect, b: Rect) => a.r < b.r + b.h && b.r < a.r + a.h && a.c < b.c + b.w && b.c < a.c + a.w

export const sameRect = (a: Rect, b: Rect) => a.r === b.r && a.c === b.c && a.h === b.h && a.w === b.w

function partition(rng: Rng, size: number, maxArea: number): Rect[] | null {
  const owner = new Int8Array(size * size).fill(-1)
  const rects: Rect[] = []
  for (let cell = 0; cell < size * size; cell++) {
    if (owner[cell] !== -1) continue
    const r = Math.floor(cell / size)
    const c = cell % size
    const options: Rect[] = []
    for (let h = 1; r + h <= size; h++) {
      for (let w = 1; c + w <= size && h * w <= maxArea; w++) {
        const rect = { r, c, h, w }
        if (h * w >= 2 && rectCells(rect, size).every((x) => owner[x] === -1)) options.push(rect)
      }
    }
    if (!options.length) return null
    const rect = pick(rng, options)
    for (const x of rectCells(rect, size)) owner[x] = rects.length
    rects.push(rect)
  }
  return rects
}

/** Every rect a clue could claim: right area and shape, covering its own cell and no other clue. */
export function candidatesFor(puzzle: Omit<PlotsPuzzle, 'solution'>, index: number): Rect[] {
  const { size, clues } = puzzle
  const clue = clues[index]!
  const cr = Math.floor(clue.cell / size)
  const cc = clue.cell % size
  const out: Rect[] = []
  for (let h = 1; h <= size; h++) {
    if (clue.area % h) continue
    const w = clue.area / h
    if (w > size) continue
    for (let r = Math.max(0, cr - h + 1); r <= cr && r + h <= size; r++) {
      for (let c = Math.max(0, cc - w + 1); c <= cc && c + w <= size; c++) {
        const rect = { r, c, h, w }
        if (clue.shape && shapeOf(rect) !== clue.shape) continue
        if (clues.some((o, j) => j !== index && contains(rect, o.cell, size))) continue
        out.push(rect)
      }
    }
  }
  return out
}

/** Exact cover over the grid. Calls `found` per solution; returning true stops the search. */
export function searchPlots(puzzle: Omit<PlotsPuzzle, 'solution'>, found: (rects: Rect[]) => boolean) {
  const { size, clues } = puzzle
  const byTopLeft: { clue: number; rect: Rect; cells: number[] }[][] = Array.from({ length: size * size }, () => [])
  clues.forEach((_, i) => {
    for (const rect of candidatesFor(puzzle, i)) byTopLeft[rect.r * size + rect.c]!.push({ clue: i, rect, cells: rectCells(rect, size) })
  })
  const covered = new Uint8Array(size * size)
  const chosen: (Rect | undefined)[] = Array(clues.length).fill(undefined)
  let stop = false

  const fill = (from: number) => {
    let cell = from
    while (cell < covered.length && covered[cell]) cell++
    if (cell === covered.length) {
      stop = found(chosen.map((rect) => rect!))
      return
    }
    for (const option of byTopLeft[cell]!) {
      if (chosen[option.clue] || option.cells.some((x) => covered[x])) continue
      chosen[option.clue] = option.rect
      for (const x of option.cells) covered[x] = 1
      fill(cell + 1)
      for (const x of option.cells) covered[x] = 0
      chosen[option.clue] = undefined
      if (stop) return
    }
  }
  fill(0)
}

function buildPlots(seed: number, difficulty: Difficulty): PlotsPuzzle {
  const rng = mulberry32(seed)
  const { size, maxArea, showShapes } = levels[difficulty]

  for (;;) {
    const rects = partition(rng, size, maxArea)
    if (!rects) continue
    const solution = shuffle(rng, rects).sort((a, b) => a.r * size + a.c - (b.r * size + b.c))
    const clues: Clue[] = solution.map((rect) => ({
      cell: pick(rng, rectCells(rect, size)),
      area: rect.h * rect.w,
      shape: rng() < showShapes ? shapeOf(rect) : null,
    }))

    for (;;) {
      let rival: Rect[] | null = null
      searchPlots({ size, clues }, (rects) => {
        if (rects.some((rect, i) => !sameRect(rect, solution[i]!))) rival = rects
        return rival !== null
      })
      if (!rival) return { size, clues, solution }
      const found = rival as Rect[]
      const fixable = clues.findIndex((clue, i) => !clue.shape && shapeOf(found[i]!) !== shapeOf(solution[i]!))
      if (fixable === -1) break
      clues[fixable]!.shape = shapeOf(solution[fixable]!)
    }
  }
}

export const plotsQuality: Quality<PlotsPuzzle> = {
  build: buildPlots,
  rate: ratePlots,
  bands: { easy: [7.5, 11], medium: [14, 20], hard: [28, 50] },
  tries: 60,
}

export const generatePlots = (seed: number, difficulty: Difficulty, day?: string): PlotsPuzzle =>
  isRated(day) ? pickRated(plotsQuality, seed, difficulty) : buildPlots(seed, difficulty)
