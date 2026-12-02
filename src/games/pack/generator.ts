import { isRated, pickRated, type Quality } from '@/core/quality'
import type { Difficulty } from '@/core/types'
import { colOf, neighbors, rowOf } from '@/lib/grid'
import { mulberry32, pick, randInt, shuffle, type Rng } from '@/lib/random'
import { ratePack } from './rating'
import { cellsAt, heightOf, widthOf, type PackBoard, type Piece } from './rules'

export interface PackPuzzle extends PackBoard {
  /** Where each piece belongs, as in the state. */
  solution: number[]
}

const levels: Record<Difficulty, { size: number; area: [min: number, max: number] }> = {
  easy: { size: 5, area: [4, 5] },
  medium: { size: 6, area: [4, 5] },
  hard: { size: 7, area: [4, 6] },
}

/** Longest side of a piece, so all of them stay readable in the tray. */
const MAX_SIDE = 4

/** Cuts the board into pieces, or returns null when a scrap is left over. */
function cut(rng: Rng, size: number, [min, max]: [number, number]): number[][] | null {
  const free = new Set(Array.from({ length: size * size }, (_, i) => i))
  const groups: number[][] = []
  for (const first of free) {
    const group = [first]
    free.delete(first)
    const area = randInt(rng, min, max)
    const fits = (cell: number) =>
      [rowOf, colOf].every((line) => {
        const lines = [...group, cell].map((x) => line(x, size))
        return Math.max(...lines) - Math.min(...lines) < MAX_SIDE
      })
    while (group.length < area) {
      const options = [...new Set(group.flatMap((cell) => neighbors({ rows: size, cols: size }, cell)))]
      const usable = options.filter((cell) => free.has(cell) && fits(cell))
      if (!usable.length) break
      const cell = pick(rng, usable)
      group.push(cell)
      free.delete(cell)
    }
    if (group.length < min) return null
    groups.push(group)
  }
  return groups
}

/** Fills the board cell by cell. Calls `found` per solution; returning true stops the search. */
export function searchPack({ size, pieces }: PackBoard, found: (at: number[]) => boolean) {
  const taken = new Uint8Array(size * size)
  // A piece that covers the first free cell does so with its own first cell.
  const firsts = pieces.map((piece) => Math.min(...piece.filter(([r]) => r === 0).map(([, c]) => c)))
  const at = Array<number>(pieces.length).fill(-1)
  const fill = (from: number): boolean => {
    let cell = from
    while (cell < taken.length && taken[cell]) cell++
    if (cell === taken.length) return found([...at])
    for (let i = 0; i < pieces.length; i++) {
      if (at[i] !== -1 || colOf(cell, size) < firsts[i]!) continue
      const cells = cellsAt(size, pieces[i]!, cell - firsts[i]!)
      if (!cells || cells.some((x) => taken[x])) continue
      for (const x of cells) taken[x] = 1
      at[i] = cell - firsts[i]!
      const stop = fill(cell + 1)
      for (const x of cells) taken[x] = 0
      at[i] = -1
      if (stop) return true
    }
    return false
  }
  fill(0)
}

const shapeKey = (piece: Piece) => piece.map(String).sort().join(' ')

/** Pieces that all differ and fit together in exactly one way. */
function buildPack(seed: number, difficulty: Difficulty): PackPuzzle {
  const rng = mulberry32(seed)
  const { size, area } = levels[difficulty]
  for (;;) {
    const groups = cut(rng, size, area)
    if (!groups) continue
    const placed = shuffle(rng, groups).map((cells) => {
      const top = Math.min(...cells.map((cell) => rowOf(cell, size)))
      const left = Math.min(...cells.map((cell) => colOf(cell, size)))
      return { at: top * size + left, piece: cells.map((cell): Piece[number] => [rowOf(cell, size) - top, colOf(cell, size) - left]) }
    })
    const pieces = placed.map(({ piece }) => piece)
    if (new Set(pieces.map(shapeKey)).size < pieces.length) continue
    let solutions = 0
    searchPack({ size, pieces }, () => ++solutions > 1)
    if (solutions === 1) return { size, pieces, solution: placed.map(({ at }) => at) }
  }
}

export const largestSide = (pieces: Piece[]) => Math.max(...pieces.flatMap((piece) => [heightOf(piece), widthOf(piece)]))

export const packQuality: Quality<PackPuzzle> = {
  build: buildPack,
  rate: ratePack,
  bands: { easy: [25, 70], medium: [110, 230], hard: [300, 650] },
  tries: 8,
}

export const generatePack = (seed: number, difficulty: Difficulty, day?: string): PackPuzzle =>
  isRated(day) ? pickRated(packQuality, seed, difficulty) : buildPack(seed, difficulty)
