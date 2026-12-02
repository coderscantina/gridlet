import { colOf, rowOf } from '@/lib/grid'
import type { TrailPuzzle } from './generator'

export interface Point {
  x: number
  y: number
}

/** Extra steps a route may take beyond the straight distance before it feels like the game is playing itself. */
const MAX_DETOUR = 4

const center = (cell: number, size: number): Point => ({ x: colOf(cell, size) + 0.5, y: rowOf(cell, size) + 0.5 })
/** Steps between two cells on an empty grid. */
const steps = (a: number, b: number, size: number) => Math.abs(rowOf(a, size) - rowOf(b, size)) + Math.abs(colOf(a, size) - colOf(b, size))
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
 * Where the line goes when a press lands on `target`: the shortest legal way there, or as close
 * to the pointer as it can get when the target is out of reach or only reachable by a long detour.
 * Null means the line stays put, which it always does over its own cells.
 */
export function steer(puzzle: TrailPuzzle, adj: number[][], path: number[], target: number, pointer: Point): number[] | null {
  const head = path.at(-1)!
  if (path.includes(target)) return null

  const { parent, depth } = explore(puzzle, adj, path)
  const reach = steps(head, target, puzzle.size)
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

/**
 * Where the line goes when a drag enters `cell`: one step back when it is the cell before the head, or
 * straight there when nothing is in the way. Null means the line stays put: it never draws a detour,
 * and crossing it elsewhere doesn't shorten it.
 */
export function follow(puzzle: TrailPuzzle, adj: number[][], path: number[], cell: number): number[] | null {
  if (cell === path.at(-2)) return path.slice(0, -1)
  if (path.includes(cell)) return null
  const { parent, depth } = explore(puzzle, adj, path)
  return depth.get(cell) === steps(path.at(-1)!, cell, puzzle.size) ? extend(path, cell, parent) : null
}

/**
 * The finished line when the last number is the only cell left and next to the head, otherwise null.
 * A fast finger often lifts just short of it, and there is nowhere else to go.
 */
export function finish(puzzle: TrailPuzzle, adj: number[][], path: number[]): number[] | null {
  const end = puzzle.numbers.indexOf(Math.max(...puzzle.numbers))
  const left = path.length === puzzle.size ** 2 - 1 && !path.includes(end)
  return left && adj[path.at(-1)!]!.includes(end) ? [...path, end] : null
}
