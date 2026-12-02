import { directions, type Direction } from '@/lib/grid'
import type { GlidePuzzle } from './generator'
import { replay, shortest } from './rules'

/** A detour this long is as bad as any longer one. */
const MAX_DETOUR = 6

/** Moves it takes to always go for the closest star, up to `max`. */
function closestFirst(puzzle: GlidePuzzle, max: number): number {
  let moves: Direction[] = []
  while (moves.length < max) {
    const { puck, collected } = replay(puzzle, moves)
    const ways = puzzle.stars
      .filter((star) => !collected.has(star))
      .flatMap((star) => [shortest({ ...puzzle, stars: [star] }, puck, new Set()) ?? []])
      .filter((way) => way.length)
    if (!ways.length) return collected.size === puzzle.stars.length ? moves.length : max
    moves = [...moves, ...ways.reduce((a, b) => (b.length < a.length ? b : a))]
  }
  return max
}

/**
 * The length of the shortest way, plus what leads off it: slides that pick up a star in the wrong order, and the
 * detour of always going for the closest star. When that works out within the limit, there is nothing to plan.
 */
export function rateGlide(puzzle: GlidePuzzle): number {
  const way = shortest(puzzle, puzzle.start, new Set())!
  let traps = 0
  way.forEach((best, i) => {
    const before = replay(puzzle, way.slice(0, i))
    for (const dir of directions) {
      if (dir === best) continue
      const { puck, collected } = replay(puzzle, [...way.slice(0, i), dir])
      if (collected.size === before.collected.size) continue
      const rest = shortest(puzzle, puck, collected)
      if (!rest || i + 1 + rest.length > way.length) traps++
    }
  })
  const detour = closestFirst(puzzle, way.length + MAX_DETOUR) - way.length
  return way.length + traps + (way.length + detour > puzzle.limit ? detour : 0)
}
