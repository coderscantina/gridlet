import { directions, neighbor, type Direction } from '@/lib/grid'

export interface GlideBoard {
  size: number
  walls: number[]
  stars: number[]
  start: number
}

export interface GlideState {
  moves: Direction[]
}

/** Cells the puck crosses until a wall or the edge stops it, start cell excluded. */
export function slide({ size, walls }: GlideBoard, from: number, dir: Direction): number[] {
  const path: number[] = []
  for (let next = neighbor(size, from, dir); next !== null && !walls.includes(next); next = neighbor(size, next, dir)) path.push(next)
  return path
}

/** Where the puck is after `moves`, and the stars it passed on the way. */
export function replay(board: GlideBoard, moves: readonly Direction[]) {
  let puck = board.start
  const collected = new Set<number>()
  for (const dir of moves) {
    for (const cell of slide(board, puck, dir)) {
      puck = cell
      if (board.stars.includes(cell)) collected.add(cell)
    }
  }
  return { puck, collected }
}

/** The shortest way to collect what is left, or null when the puck can't reach it all. Tries every position, so it is exact. */
export function shortest(board: GlideBoard, from: number, collected: ReadonlySet<number>): Direction[] | null {
  const all = 2 ** board.stars.length - 1
  const bitOf = (cell: number) => {
    const i = board.stars.indexOf(cell)
    return i < 0 ? 0 : 1 << i
  }
  const key = (cell: number, stars: number) => stars * board.size ** 2 + cell
  const start = { cell: from, stars: [...collected].reduce((mask, cell) => mask | bitOf(cell), 0), dir: null, before: null }
  interface Step {
    cell: number
    stars: number
    dir: Direction | null
    before: Step | null
  }
  const seen = new Set([key(start.cell, start.stars)])
  const queue: Step[] = [start]
  // The queue grows while it is walked, which makes this a breadth-first search.
  for (const step of queue) {
    if (step.stars === all) {
      const moves: Direction[] = []
      for (let s: Step | null = step; s?.dir; s = s.before) moves.unshift(s.dir)
      return moves
    }
    for (const dir of directions) {
      const path = slide(board, step.cell, dir)
      const cell = path.at(-1)
      if (cell === undefined) continue
      const stars = path.reduce((mask, c) => mask | bitOf(c), step.stars)
      if (seen.has(key(cell, stars))) continue
      seen.add(key(cell, stars))
      queue.push({ cell, stars, dir, before: step })
    }
  }
  return null
}

/** The next move of a shortest way, first stepping back over moves that leave too few for the rest. */
export function nextHint(board: GlideBoard & { limit: number }, { moves }: GlideState): GlideState | null {
  for (let kept = moves.length; kept >= 0; kept--) {
    const before = moves.slice(0, kept)
    const { puck, collected } = replay(board, before)
    const rest = shortest(board, puck, collected)
    if (rest && kept + rest.length <= board.limit) return rest.length ? { moves: [...before, rest[0]!] } : null
  }
  return null
}
