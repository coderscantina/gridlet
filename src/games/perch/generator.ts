import { isRated, pickRated, type Quality } from '@/core/quality'
import type { Difficulty } from '@/core/types'
import { colOf, neighbors, rowOf } from '@/lib/grid'
import { mulberry32, pick, shuffle, type Rng } from '@/lib/random'
import { ratePerch } from './rating'
import { clash, type PerchBoard } from './rules'

export interface PerchPuzzle extends PerchBoard {
  /** One cell per area, in the order of the areas. */
  solution: number[]
}

const sizes: Record<Difficulty, number> = { easy: 6, medium: 7, hard: 8 }

/** One cell per row and column, none touching. */
function scatter(rng: Rng, size: number): number[] {
  for (;;) {
    const cols = shuffle(
      rng,
      Array.from({ length: size }, (_, i) => i),
    )
    if (cols.every((col, row) => !row || Math.abs(col - cols[row - 1]!) > 1)) return cols.map((col, row) => row * size + col)
  }
}

/** Grows an area from every seed until the grid is full. */
function growAreas(rng: Rng, size: number, seeds: number[]): number[] {
  const areas = Array<number>(size * size).fill(-1)
  seeds.forEach((cell, area) => (areas[cell] = area))
  const open = [...seeds]
  while (open.length) {
    const i = Math.floor(rng() * open.length)
    const free = neighbors({ rows: size, cols: size }, open[i]!).filter((cell) => areas[cell] === -1)
    if (!free.length) {
      open.splice(i, 1)
      continue
    }
    const cell = pick(rng, free)
    areas[cell] = areas[open[i]!]!
    open.push(cell)
  }
  return areas
}

/** A set of cells as bits, 32 per number. Finding a hard board takes hundreds of layouts, and phones are slow. */
type Mask = [low: number, high: number]

function maskOf(cells: number[]): Mask {
  const mask: Mask = [0, 0]
  for (const cell of cells) mask[cell >> 5]! |= 1 << (cell & 31)
  return mask
}

/** What only depends on the size: rows and columns, and per cell the cells that share neither with it and don't touch it. */
function layout(size: number) {
  const cells = Array.from({ length: size * size }, (_, i) => i)
  const alone = { size, areas: cells }
  return {
    cells,
    lines: Array.from({ length: size }, (_, i) =>
      [rowOf, colOf].map((line) => maskOf(cells.filter((cell) => line(cell, size) === i))),
    ).flat(),
    apart: cells.map((cell) => maskOf(cells.filter((other) => !clash(alone, cell, other)))),
  }
}

/**
 * Rules out every cell that would leave a row, column or area without a place for its bird, over and over,
 * and returns the cells that are left. One per row means solved: nobody has to guess, and there is no second solution.
 */
function deduce({ size, areas }: PerchBoard, { cells, lines, apart }: ReturnType<typeof layout>): number[] {
  const areaMasks = Array.from({ length: size }, (): Mask => [0, 0])
  for (const cell of cells) areaMasks[areas[cell]!]![cell >> 5]! |= 1 << (cell & 31)
  const groups = [...lines, ...areaMasks]
  for (let open = cells; ;) {
    const openMask = maskOf(open)
    const next = open.filter((cell) => {
      // Where the other birds could still sit with one on this cell, which also serves its own row, column and area.
      const rest = apart[cell]!.map((bits, i) => bits & openMask[i]! & ~areaMasks[areas[cell]!]![i]!)
      rest[cell >> 5]! |= 1 << (cell & 31)
      return groups.every(([low, high]) => (low & rest[0]!) | (high & rest[1]!))
    })
    if (next.length === open.length) return next
    open = next
  }
}

/** Whether the area stays in one piece, and more than a single cell, without `cell`. A single cell would give its bird away. */
function canLose(size: number, areas: number[], cell: number): boolean {
  const rest = areas.flatMap((area, other) => (area === areas[cell] && other !== cell ? [other] : []))
  const reached = new Set(rest.slice(0, 1))
  for (const at of reached) for (const next of neighbors({ rows: size, cols: size }, at)) if (rest.includes(next)) reached.add(next)
  return rest.length > 1 && reached.size === rest.length
}

/** Border moves tried on a layout before starting over. */
const REPAIRS = 400

function buildPerch(seed: number, difficulty: Difficulty): PerchPuzzle {
  const rng = mulberry32(seed)
  const size = sizes[difficulty]
  const shared = layout(size)
  for (;;) {
    const solution = scatter(rng, size)
    let areas = growAreas(rng, size, solution)
    if (solution.some((_, area) => areas.indexOf(area) === areas.lastIndexOf(area))) continue
    let open = deduce({ size, areas }, shared)
    for (let i = 0; i < REPAIRS && open.length > size; i++) {
      // Hands a cell that deduction couldn't rule out to the area next door, and keeps that when it helps.
      const cell = pick(rng, open)
      const area = areas[pick(rng, neighbors({ rows: size, cols: size }, cell))]!
      if (area === areas[cell] || solution.includes(cell) || !canLose(size, areas, cell)) continue
      const changed = areas.with(cell, area)
      const left = deduce({ size, areas: changed }, shared)
      if (left.length <= open.length) [areas, open] = [changed, left]
    }
    if (open.length === size) return { size, areas, solution }
  }
}

export const perchQuality: Quality<PerchPuzzle> = {
  build: buildPerch,
  rate: ratePerch,
  bands: { easy: [14, 20], medium: [21.5, 27.5], hard: [30, 50] },
  tries: 8,
}

export const generatePerch = (seed: number, difficulty: Difficulty, day?: string): PerchPuzzle =>
  isRated(day) ? pickRated(perchQuality, seed, difficulty) : buildPerch(seed, difficulty)
