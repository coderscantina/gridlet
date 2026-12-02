import { isRated, pickRated, type Quality } from '@/core/quality'
import type { Difficulty } from '@/core/types'
import { mulberry32, shuffle } from '@/lib/random'
import { rateGlide } from './rating'
import { shortest, type GlideBoard } from './rules'

export interface GlidePuzzle extends GlideBoard {
  /** Moves the player has. */
  limit: number
}

const levels: Record<Difficulty, { size: number; walls: number; stars: number; moves: [min: number, max: number]; spare: number }> = {
  easy: { size: 6, walls: 6, stars: 3, moves: [5, 7], spare: 3 },
  medium: { size: 7, walls: 8, stars: 4, moves: [8, 10], spare: 2 },
  hard: { size: 8, walls: 11, stars: 5, moves: [11, 14], spare: 1 },
}

/** Scatters walls and stars until the shortest way through has the length the difficulty asks for. */
function buildGlide(seed: number, difficulty: Difficulty): GlidePuzzle {
  const rng = mulberry32(seed)
  const { size, walls, stars, moves, spare } = levels[difficulty]
  const cells = Array.from({ length: size * size }, (_, i) => i)
  for (;;) {
    const spots = shuffle(rng, cells)
    const board = { size, walls: spots.slice(0, walls), stars: spots.slice(walls, walls + stars), start: spots[walls + stars]! }
    const best = shortest(board, board.start, new Set())?.length ?? 0
    if (best >= moves[0] && best <= moves[1]) return { ...board, limit: best + spare }
  }
}

export const glideQuality: Quality<GlidePuzzle> = {
  build: buildGlide,
  rate: rateGlide,
  bands: { easy: [5, 9], medium: [11, 15], hard: [16, 22] },
  tries: 30,
}

export const generateGlide = (seed: number, difficulty: Difficulty, day?: string): GlidePuzzle =>
  isRated(day) ? pickRated(glideQuality, seed, difficulty) : buildGlide(seed, difficulty)
