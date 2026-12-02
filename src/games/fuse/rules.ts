/**
 * Cell encoding: 0 is empty, a positive number is a tile of that value,
 * a negative number is a multiplier (-2 is ×2). Plain numbers keep boards cheap to copy and hash.
 */
export type Cells = readonly number[]

export interface Move {
  from: number
  to: number
}

export const directions = ['up', 'down', 'left', 'right'] as const
export type Direction = (typeof directions)[number]

export const isTile = (v: number) => v > 0
export const isMultiplier = (v: number) => v < 0

const step: Record<Direction, [number, number]> = { up: [-1, 0], down: [1, 0], left: [0, -1], right: [0, 1] }

/** The cell next to `cell` in a direction, or null at the edge. */
export function neighbor(size: number, cell: number, dir: Direction): number | null {
  const [dr, dc] = step[dir]
  const r = Math.floor(cell / size) + dr
  const c = (cell % size) + dc
  return r >= 0 && r < size && c >= 0 && c < size ? r * size + c : null
}

/** Where a tile goes in a direction: its neighbour, if that is an equal tile or a multiplier. */
export function target(size: number, cells: Cells, from: number, dir: Direction): number | null {
  const value = cells[from]!
  const to = neighbor(size, from, dir)
  if (!isTile(value) || to === null) return null
  const other = cells[to]!
  return other === value || isMultiplier(other) ? to : null
}

export function legalMoves(size: number, cells: Cells): Move[] {
  const out: Move[] = []
  cells.forEach((v, from) => {
    if (!isTile(v)) return
    for (const dir of directions) {
      const to = target(size, cells, from, dir)
      if (to !== null) out.push({ from, to })
    }
  })
  return out
}

/** Equal tiles add up, a multiplier scales the tile that lands on it. */
export const fused = (mover: number, other: number) => (isMultiplier(other) ? mover * -other : mover + other)

export const countPieces = (cells: Cells) => cells.reduce((n, v) => n + (v === 0 ? 0 : 1), 0)

export interface Board {
  cells: number[]
  /** Stable identity per piece, so the view can slide tiles instead of redrawing them. */
  ids: number[]
}

export function applyMove(board: Board, { from, to }: Move): Board {
  const cells = [...board.cells]
  const ids = [...board.ids]
  cells[to] = fused(cells[from]!, cells[to]!)
  ids[to] = ids[from]!
  cells[from] = 0
  ids[from] = -1
  return { cells, ids }
}

/**
 * Whether the tile values could fuse into one at all, ignoring positions. Every multiplier must be
 * used, and at the smallest value, an odd tile out needs a multiplier because nothing else is that small.
 */
export function countsWork(cells: Cells): boolean {
  const levels = new Map<number, number>()
  let x2 = 0
  let x4 = 0
  for (const v of cells) {
    if (v === -2) x2++
    else if (v === -4) x4++
    else if (v > 0) levels.set(v, (levels.get(v) ?? 0) + 1)
  }
  const fits = (levels: Map<number, number>, x2: number, x4: number): boolean => {
    let total = 0
    for (const n of levels.values()) total += n
    if (total <= 1) return true
    const low = Math.min(...levels.keys())
    const n = levels.get(low)!
    for (let a2 = 0; a2 <= Math.min(x2, n); a2++) {
      for (let a4 = 0; a4 <= Math.min(x4, n - a2); a4++) {
        const pairs = n - a2 - a4
        if (pairs % 2) continue
        const next = new Map(levels)
        next.delete(low)
        const add = (v: number, k: number) => k && next.set(v, (next.get(v) ?? 0) + k)
        add(low * 2, pairs / 2 + a2)
        add(low * 4, a4)
        if (fits(next, x2 - a2, x4 - a4)) return true
      }
    }
    return false
  }
  return fits(levels, x2, x4)
}

const moveKey = ({ from, to }: Move) => `${from}>${to}`

/** `dead` is proven: no sequence of moves fuses the board. `unknown` means the budget ran out first. */
export type Outlook = { status: 'solvable'; moves: Move[] } | { status: 'dead' } | { status: 'unknown' }

/**
 * Searches for moves that fuse the board into one tile, visiting at most `budget` boards.
 * Depth-first with a memo of dead ends. Moves from `prefer` go first, in its order, so a board
 * on the way of a known solution follows it straight away.
 */
export function solve(size: number, start: Cells, prefer: readonly Move[] = [], budget = 20_000): Outlook {
  const order = new Map(prefer.map((m, i) => [moveKey(m), i]))
  const rank = (m: Move) => order.get(moveKey(m)) ?? prefer.length
  const dead = new Set<string>()
  const path: Move[] = []
  let left = budget
  const walk = (cells: number[]): boolean => {
    if (countPieces(cells) === 1) return isTile(cells.find((v) => v !== 0)!)
    const key = cells.join(',')
    if (dead.has(key) || --left < 0) return false
    if (!countsWork(cells)) {
      dead.add(key)
      return false
    }
    for (const move of legalMoves(size, cells).sort((a, b) => rank(a) - rank(b))) {
      const next = [...cells]
      next[move.to] = fused(cells[move.from]!, cells[move.to]!)
      next[move.from] = 0
      path.push(move)
      if (walk(next)) return true
      path.pop()
    }
    if (left >= 0) dead.add(key)
    return false
  }
  if (walk([...start])) return { status: 'solvable', moves: path }
  return left >= 0 ? { status: 'dead' } : { status: 'unknown' }
}

/** Replays moves from the start, tracking piece identity for animation. */
export function replay(start: Cells, moves: readonly Move[]): Board {
  return moves.reduce(applyMove, { cells: [...start], ids: start.map((v, i) => (v === 0 ? -1 : i)) })
}
