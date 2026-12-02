import { isIntList } from '@/lib/ints'
import { adjacency, type TrailPuzzle } from './generator'

/** One unbroken line through every cell that respects the walls and meets the checkpoints in order. */
export function verifyTrail(puzzle: TrailPuzzle, state: { path?: unknown }): boolean {
  const { path } = state
  if (!isIntList(path) || path.length !== puzzle.size ** 2 || new Set(path).size !== path.length) return false
  const adj = adjacency(puzzle)
  const met = path.map((cell) => puzzle.numbers[cell]).filter(Boolean)
  return (
    path.every((cell, i) => i === 0 || adj[path[i - 1]!]?.includes(cell)) &&
    met.length === Math.max(...puzzle.numbers) &&
    met.every((n, i) => n === i + 1) &&
    puzzle.numbers[path[0]!] === 1 &&
    puzzle.numbers[path.at(-1)!] === met.length
  )
}
