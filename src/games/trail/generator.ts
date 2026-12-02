import { hamiltonianPath, neighbors, type GridSize } from '@/lib/grid'
import { mulberry32, shuffle, type Rng } from '@/lib/random'
import { isRated, pickRated, type Quality } from '@/core/quality'
import type { Difficulty } from '@/core/types'
import { rateTrail } from './rating'

export interface TrailPuzzle {
  size: number
  /** Checkpoint number per cell (1-based), 0 for a plain cell. */
  numbers: number[]
  /** Blocked edges between adjacent cells, stored as [low, high]. */
  walls: [number, number][]
  solution: number[]
}

const levels: Record<Difficulty, { size: number; checkpoints: number; walls: number; attempts: number }> = {
  easy: { size: 5, checkpoints: 7, walls: 0, attempts: 3 },
  medium: { size: 6, checkpoints: 6, walls: 3, attempts: 10 },
  hard: { size: 7, checkpoints: 5, walls: 6, attempts: 16 },
}

const SEARCH_BUDGET = 400_000

export const wallKey = (a: number, b: number) => (a < b ? `${a}:${b}` : `${b}:${a}`)

export function adjacency(puzzle: Pick<TrailPuzzle, 'size' | 'walls'>): number[][] {
  const grid: GridSize = { rows: puzzle.size, cols: puzzle.size }
  const blocked = new Set(puzzle.walls.map(([a, b]) => wallKey(a, b)))
  return Array.from({ length: puzzle.size ** 2 }, (_, c) => neighbors(grid, c).filter((nb) => !blocked.has(wallKey(c, nb))))
}

/**
 * Walks every path that respects the checkpoints and walls.
 * Calls `found` per solution; returning true stops the search. Calls `visit` per path on the way, which it must not keep.
 * Returns false when the node budget ran out before the search finished.
 */
export function searchTrail(
  puzzle: Omit<TrailPuzzle, 'solution'>,
  found: (path: number[]) => boolean,
  visit?: (path: readonly number[]) => void,
): boolean {
  const n = puzzle.size ** 2
  const adj = adjacency(puzzle)
  const last = Math.max(...puzzle.numbers)
  const start = puzzle.numbers.indexOf(1)
  const end = puzzle.numbers.indexOf(last)
  const visited = new Uint8Array(n)
  const path = [start]
  const queue = new Int32Array(n)
  const seen = new Uint8Array(n)
  let nodes = 0
  let stop = false

  const isDeadEnd = (u: number, head: number) => {
    if (visited[u]) return false
    let free = 0
    for (const v of adj[u]!) if (!visited[v] || v === head) free++
    return u === end ? free < 1 : free < 2
  }

  const connected = (head: number) => {
    seen.fill(0)
    let size = 0
    let reached = 0
    queue[size++] = head
    seen[head] = 1
    for (let i = 0; i < size; i++) {
      for (const v of adj[queue[i]!]!) {
        if (seen[v] || visited[v]) continue
        seen[v] = 1
        reached++
        queue[size++] = v
      }
    }
    return reached === n - path.length
  }

  const walk = (cell: number, next: number) => {
    if (stop) return
    if (++nodes > SEARCH_BUDGET) {
      stop = true
      return
    }
    visit?.(path)
    if (path.length === n) {
      if (cell === end) stop = found([...path])
      return
    }
    for (const nb of adj[cell]!) {
      if (visited[nb]) continue
      const num = puzzle.numbers[nb]!
      if (num && num !== next) continue
      if (nb === end && path.length !== n - 1) continue
      visited[nb] = 1
      path.push(nb)
      const ok = !adj[cell]!.some((u) => isDeadEnd(u, nb)) && !isDeadEnd(end, nb) && connected(nb)
      if (ok) walk(nb, num ? next + 1 : next)
      path.pop()
      visited[nb] = 0
      if (stop) return
    }
  }

  visited[start] = 1
  walk(start, 2)
  return nodes <= SEARCH_BUDGET
}

function numbering(n: number, solution: number[], marked: Set<number>): number[] {
  const numbers = Array<number>(n).fill(0)
  ;[...marked].sort((a, b) => a - b).forEach((index, rank) => (numbers[solution[index]!] = rank + 1))
  return numbers
}

/** Picks an unused clue index that the rival path visits out of order. */
function killingClue(rival: number[], marked: Set<number>, order: Map<number, number>, candidates: number[]) {
  const breaks = (extra: number) => {
    let last = -1
    for (const cell of rival) {
      const index = order.get(cell)!
      if (!marked.has(index) && index !== extra) continue
      if (index < last) return true
      last = index
    }
    return false
  }
  return candidates.find((i) => !marked.has(i) && breaks(i)) ?? candidates.find((i) => !marked.has(i))
}

const clueCount = (p: TrailPuzzle) => p.numbers.filter(Boolean).length

/**
 * Puzzles from before `RATED_FROM`: the one of several that needs the fewest clues. Keep it as it is,
 * the archive still plays them.
 */
function fewestClues(seed: number, difficulty: Difficulty): TrailPuzzle {
  const rng = mulberry32(seed)
  const level = levels[difficulty]
  let best: TrailPuzzle | null = null
  for (let i = 0; i < level.attempts; i++) {
    const candidate = buildTrail(rng, level)
    if (!best || clueCount(candidate) < clueCount(best)) best = candidate
  }
  return best!
}

/** A puzzle with exactly one solution: random path, sparse clues, then clues added until no rival path survives. */
function buildTrail(rng: Rng, level: (typeof levels)[Difficulty]): TrailPuzzle {
  const size = level.size
  const n = size * size
  const solution = hamiltonianPath({ rows: size, cols: size }, rng)
  const order = new Map(solution.map((cell, i) => [cell, i]))

  const candidates: [number, number][] = []
  for (let c = 0; c < n; c++) {
    for (const nb of neighbors({ rows: size, cols: size }, c)) {
      if (nb > c && Math.abs(order.get(c)! - order.get(nb)!) !== 1) candidates.push([c, nb])
    }
  }
  const walls = shuffle(rng, candidates).slice(0, level.walls)

  const marked = new Set([0, n - 1])
  const interior = shuffle(
    rng,
    Array.from({ length: n - 2 }, (_, i) => i + 1),
  )
  for (const index of interior) {
    if (marked.size >= level.checkpoints) break
    if (![...marked].some((m) => Math.abs(m - index) < 3)) marked.add(index)
  }

  for (let guard = 0; guard < n; guard++) {
    const numbers = numbering(n, solution, marked)
    let rival: number[] | null = null
    const finished = searchTrail({ size, numbers, walls }, (path) => {
      if (path.some((cell, i) => cell !== solution[i])) rival = path
      return rival !== null
    })
    if (finished && !rival) return { size, numbers, walls, solution }
    const add = rival ? killingClue(rival, marked, order, interior) : interior.find((i) => !marked.has(i))
    if (add === undefined) break
    marked.add(add)
  }
  return { size, numbers: numbering(n, solution, marked), walls, solution }
}

export const trailQuality: Quality<TrailPuzzle> = {
  build: (seed, difficulty) => buildTrail(mulberry32(seed), levels[difficulty]),
  rate: rateTrail,
  bands: { easy: [15, 35], medium: [50, 90], hard: [115, 190] },
  tries: 16,
}

export const generateTrail = (seed: number, difficulty: Difficulty, day?: string): TrailPuzzle =>
  isRated(day) ? pickRated(trailQuality, seed, difficulty) : fewestClues(seed, difficulty)
