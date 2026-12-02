import { colOf, rowOf } from '@/lib/grid'

export interface PerchBoard {
  size: number
  /** The area each cell belongs to. There are as many areas as rows. */
  areas: number[]
}

export interface PerchState {
  birds: number[]
  /** Cells the player ruled out. */
  marks: number[]
}

/** Whether birds on these two cells would be in each other's way: same row, column or area, or touching. */
export function clash({ size, areas }: PerchBoard, a: number, b: number): boolean {
  const dr = Math.abs(rowOf(a, size) - rowOf(b, size))
  const dc = Math.abs(colOf(a, size) - colOf(b, size))
  return a !== b && (dr === 0 || dc === 0 || areas[a] === areas[b] || (dr === 1 && dc === 1))
}

/** Adds a bird, dropping any it clashes with. */
export const perch = (board: PerchBoard, { birds, marks }: PerchState, cell: number): PerchState => ({
  birds: [...birds.filter((bird) => !clash(board, bird, cell)), cell],
  marks: marks.filter((mark) => mark !== cell),
})

/** Places the missing bird that is easiest to see: the one whose area has the fewest cells left. */
export function nextHint(board: PerchBoard & { solution: number[] }, state: PerchState): PerchState | null {
  const missing = board.solution.filter((cell) => !state.birds.includes(cell))
  const open = (cell: number) =>
    board.areas.filter((area, other) => area === board.areas[cell] && !state.birds.some((bird) => clash(board, bird, other))).length
  const easiest = missing.sort((a, b) => open(a) - open(b))[0]
  return easiest === undefined ? null : perch(board, state, easiest)
}
