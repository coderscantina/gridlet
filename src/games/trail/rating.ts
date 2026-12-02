import { searchTrail, type TrailPuzzle } from './generator'

/**
 * How far one can draw past each wrong turn before the line can't be finished, over the whole board. Turns that
 * cut off a cell at once don't count, everybody sees those.
 */
export function rateTrail(puzzle: TrailPuzzle): number {
  const { solution } = puzzle
  const detours = new Map<number, number>()
  const finished = searchTrail(
    puzzle,
    () => false,
    (path) => {
      const turn = path.findIndex((cell, i) => cell !== solution[i])
      if (turn === -1) return
      const key = turn * solution.length + path[turn]!
      detours.set(key, Math.max(detours.get(key) ?? 0, path.length - turn))
    },
  )
  return finished ? [...detours.values()].reduce((sum, length) => sum + length, 0) : Infinity
}
