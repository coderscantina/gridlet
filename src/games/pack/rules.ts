import { colOf, rowOf } from '@/lib/grid'

/** Cells of a piece as `[row, column]` from the top left corner of its box. */
export type Piece = [row: number, col: number][]

export interface PackBoard {
  size: number
  pieces: Piece[]
}

export interface PackState {
  /** Per piece, the board cell under the top left corner of its box. Null while it waits in the tray. */
  at: (number | null)[]
}

export const heightOf = (piece: Piece) => Math.max(...piece.map(([r]) => r)) + 1
export const widthOf = (piece: Piece) => Math.max(...piece.map(([, c]) => c)) + 1

/** Board cells the piece covers at `at`, or null when it would stick out. */
export function cellsAt(size: number, piece: Piece, at: number): number[] | null {
  const top = rowOf(at, size)
  const left = colOf(at, size)
  if (at < 0 || top + heightOf(piece) > size || left + widthOf(piece) > size) return null
  return piece.map(([r, c]) => (top + r) * size + left + c)
}

/** The piece on every board cell, or null. */
export function owners({ size, pieces }: PackBoard, { at }: PackState): (number | null)[] {
  const out = Array<number | null>(size * size).fill(null)
  at.forEach((spot, piece) => spot !== null && cellsAt(size, pieces[piece]!, spot)?.forEach((cell) => (out[cell] = piece)))
  return out
}

/** How far from its landing spot a piece may be let go, in cells. */
const SNAP = 0.85

/**
 * Where a piece held with its top left corner at `row`, `col` would land: the closest spot where it
 * fits between the others, or null when none is near.
 */
export function landing(board: PackBoard, state: PackState, piece: number, row: number, col: number): number | null {
  const { size, pieces } = board
  const taken = owners(board, state)
  let best: number | null = null
  let bestGap = SNAP
  for (let at = 0; at < size * size; at++) {
    const gap = Math.hypot(rowOf(at, size) - row, colOf(at, size) - col)
    if (gap >= bestGap) continue
    const fits = cellsAt(size, pieces[piece]!, at)?.every((cell) => taken[cell] === null || taken[cell] === piece)
    if (fits) [best, bestGap] = [at, gap]
  }
  return best
}

export const move = ({ at }: PackState, piece: number, to: number | null): PackState => ({ at: at.with(piece, to) })

/** Puts the first piece that isn't where it belongs into place. Pieces in its way go back to the tray. */
export function nextHint(board: PackBoard & { solution: number[] }, state: PackState): PackState | null {
  const { solution } = board
  const piece = solution.findIndex((to, i) => state.at[i] !== to)
  if (piece === -1) return null
  const taken = owners(board, state)
  const inTheWay = new Set(cellsAt(board.size, board.pieces[piece]!, solution[piece]!)!.map((cell) => taken[cell]))
  return move({ at: state.at.map((spot, i) => (inTheWay.has(i) ? null : spot)) }, piece, solution[piece]!)
}
