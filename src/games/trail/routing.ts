import { colOf, rowOf } from '@/lib/grid'
import type { TrailPuzzle } from './generator'

export interface Point {
  x: number
  y: number
}

/** Extra steps a route may take beyond the straight distance before it feels like the game is playing itself. */
const MAX_DETOUR = 4

/** Steps the line catches up once the finger has run over it: just enough to forgive clipping a corner. */
const MAX_REJOIN = 2

const center = (cell: number, size: number): Point => ({ x: colOf(cell, size) + 0.5, y: rowOf(cell, size) + 0.5 })
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y)

/** Next checkpoint number the line has to reach. */
export const expectedAfter = (puzzle: TrailPuzzle, path: number[]) => path.filter((c) => puzzle.numbers[c]).length + 1

/**
 * Shortest legal routes from the head through free cells. Wrong checkpoints and walls block,
 * the final checkpoint may end a route but never sits in the middle of one.
 * Among equally short routes it prefers cells with fewer free neighbours, so the line hugs
 * edges and its own body instead of stranding single cells.
 */
function explore(puzzle: TrailPuzzle, adj: number[][], path: number[]) {
  const used = new Set(path)
  const last = Math.max(...puzzle.numbers)
  const end = puzzle.numbers.indexOf(last)
  const freeDegree = (cell: number) => adj[cell]!.filter((n) => !used.has(n)).length
  const head = path.at(-1)!
  const parent = new Map<number, number>([[head, -1]])
  const depth = new Map<number, number>([[head, 0]])
  const expected = new Map<number, number>([[head, expectedAfter(puzzle, path)]])
  const queue = [head]
  for (let i = 0; i < queue.length; i++) {
    const cell = queue[i]!
    if (cell === end && cell !== head) continue
    const options = adj[cell]!.filter((n) => !used.has(n) && !parent.has(n)).sort((a, b) => freeDegree(a) - freeDegree(b))
    for (const next of options) {
      const num = puzzle.numbers[next]!
      const want = expected.get(cell)!
      if (num && num !== want) continue
      parent.set(next, cell)
      depth.set(next, depth.get(cell)! + 1)
      expected.set(next, num ? want + 1 : want)
      queue.push(next)
    }
  }
  return { parent, depth }
}

/** `path` extended to `goal`, which `explore` must have reached. */
function extend(path: number[], goal: number, parent: Map<number, number>) {
  const route: number[] = []
  for (let cell = goal; cell !== path.at(-1); cell = parent.get(cell)!) route.push(cell)
  return [...path, ...route.reverse()]
}

/**
 * Where the line goes when the pointer is over `target`: the shortest legal way there, or as close
 * to the pointer as it can get when the target is out of reach or only reachable by a long detour.
 * Null means the line stays put, which it always does over its own cells.
 */
export function steer(puzzle: TrailPuzzle, adj: number[][], path: number[], target: number, pointer: Point): number[] | null {
  const head = path.at(-1)!
  if (path.includes(target)) return null

  const { parent, depth } = explore(puzzle, adj, path)
  const reach =
    Math.abs(rowOf(target, puzzle.size) - rowOf(head, puzzle.size)) + Math.abs(colOf(target, puzzle.size) - colOf(head, puzzle.size))
  let goal: number | undefined = (depth.get(target) ?? Infinity) <= reach + MAX_DETOUR ? target : undefined
  if (goal === undefined) {
    let best = distance(center(head, puzzle.size), pointer) - 0.35
    for (const [cell, d] of depth) {
      if (d === 0 || d > reach) continue
      const gap = distance(center(cell, puzzle.size), pointer)
      if (gap < best) {
        best = gap
        goal = cell
      }
    }
  }
  return goal === undefined ? null : extend(path, goal, parent)
}

/** Like `steer`, for a finger that ran over the line: only picks up again next to the head, never by a longer route. */
export function rejoin(puzzle: TrailPuzzle, adj: number[][], path: number[], target: number): number[] | null {
  if (path.includes(target)) return null
  const { parent, depth } = explore(puzzle, adj, path)
  return (depth.get(target) ?? Infinity) <= MAX_REJOIN ? extend(path, target, parent) : null
}
