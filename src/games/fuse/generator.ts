import type { Difficulty } from '@/core/types'
import { directions, neighbor } from '@/lib/grid'
import { mulberry32, shuffle, type Rng } from '@/lib/random'
import { legalMoves, type Move } from './rules'

export interface FusePuzzle {
  size: number
  /** Starting board, encoded as in `rules.ts`. */
  cells: number[]
  /** One known way to fuse everything, used for hints. */
  solution: Move[]
}

const levels: Record<Difficulty, { size: number; multipliers: number; top: number }> = {
  easy: { size: 4, multipliers: 2, top: 512 },
  medium: { size: 5, multipliers: 3, top: 2048 },
  hard: { size: 5, multipliers: 5, top: 4096 },
}

/** Reverse moves available on a board: un-fuse a tile into itself plus a new tile on an empty neighbour. */
function unfusions(size: number, cells: number[], multiplier: boolean): { at: number; from: number; factor: number }[] {
  const out: { at: number; from: number; factor: number }[] = []
  cells.forEach((value, at) => {
    if (value <= 1) return
    for (const dir of directions) {
      const from = neighbor(size, at, dir)
      if (from === null || cells[from] !== 0) continue
      if (!multiplier) out.push({ at, from, factor: 1 })
      else for (const factor of [2, 4]) if (value % factor === 0) out.push({ at, from, factor })
    }
  })
  return out
}

/** Picks an option with odds proportional to the tile's value, so big tiles break up first. */
function weighted<T extends { at: number }>(rng: Rng, options: T[], cells: number[]): T {
  const total = options.reduce((sum, o) => sum + Math.sqrt(cells[o.at]!), 0)
  let roll = rng() * total
  return options.find((o) => (roll -= Math.sqrt(cells[o.at]!)) < 0) ?? options.at(-1)!
}

/**
 * Builds a board backwards from one tile until it is full: each step splits a tile in two, or turns it
 * into a multiplier with a smaller tile beside it. Played forwards, that is a full solution.
 */
function build(rng: Rng, size: number, multipliers: number, top: number): FusePuzzle | null {
  const cells = Array<number>(size * size).fill(0)
  cells[Math.floor(rng() * cells.length)] = top
  const kinds = shuffle(
    rng,
    Array.from({ length: cells.length - 1 }, (_, i) => i < multipliers),
  )
  const reversed: Move[] = []
  for (const multiplier of kinds) {
    const options = unfusions(size, cells, multiplier)
    if (!options.length) return null
    const { at, from, factor } = weighted(rng, options, cells)
    const value = cells[at]!
    cells[at] = multiplier ? -factor : value / 2
    cells[from] = multiplier ? value / factor : value / 2
    reversed.push({ from, to: at })
  }
  return { size, cells, solution: reversed.reverse() }
}

/** Boards tried per puzzle; the one with the fewest opening moves wins, so play is about reading, not luck. */
const CANDIDATES = 150

export function generateFuse(seed: number, difficulty: Difficulty): FusePuzzle {
  const rng = mulberry32(seed)
  const { size, multipliers, top } = levels[difficulty]
  let best: FusePuzzle | null = null
  let bestMoves = Infinity
  for (let tries = 0; tries < CANDIDATES || !best; tries++) {
    const puzzle = build(rng, size, multipliers, top)
    if (!puzzle) continue
    const moves = legalMoves(size, puzzle.cells).length
    if (moves < bestMoves) [best, bestMoves] = [puzzle, moves]
  }
  return best
}
