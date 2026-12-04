import { colOf, rowOf } from '@/lib/grid'

export const SIZE = 6
const HALF = SIZE / 2

export const EMPTY = -1
export const SUN = 0
export const MOON = 1
export const opposite = (kind: number) => 1 - kind

/** Between two neighbouring cells, `a` before `b`. */
export interface Sign {
  a: number
  b: number
  same: boolean
}

export interface DuskClues {
  /** What each cell starts with, mostly `EMPTY`. */
  givens: number[]
  signs: Sign[]
}

export interface DuskState {
  cells: number[]
  /**
   * How often the player went to each cell to change it. Tapping through sun and moon is one visit, so finding the
   * right one is free. Coming back to a cell that was filled is another, and costs ink. Filling an empty one isn't.
   */
  visits: number[]
  /** The cell of the running visit. */
  last: number | null
}

const positions = Array.from({ length: SIZE }, (_, i) => i)
/** The cells of every row, then of every column. */
export const lines: readonly (readonly number[])[] = [
  ...positions.map((row) => positions.map((col) => row * SIZE + col)),
  ...positions.map((col) => positions.map((row) => row * SIZE + col)),
]
/** The row and the column of a cell, as indices of `lines`. */
export const linesOf = (cell: number) => [rowOf(cell, SIZE), SIZE + colOf(cell, SIZE)]

/** All ways to fill a line by the rules, signs aside. */
export const fillings: readonly (readonly number[])[] = Array.from({ length: 2 ** SIZE }, (_, bits) =>
  positions.map((i) => (bits >> i) & 1),
).filter((line) => line.filter(Boolean).length === HALF && line.every((kind, i) => i < 2 || kind !== line[i - 1] || kind !== line[i - 2]))

export const initialState = ({ givens }: DuskClues): DuskState => ({ cells: givens, visits: givens.map(() => 0), last: null })

/** Sets a cell. `visiting` stays on it, so the next change is still part of the same visit. */
export const put = ({ cells, visits, last }: DuskState, cell: number, kind: number, visiting = true): DuskState => ({
  cells: cells.with(cell, kind),
  visits: visits[cell] && (cell === last || cells[cell] === EMPTY) ? visits : visits.with(cell, visits[cell]! + 1),
  last: visiting ? cell : null,
})

/** What a tap makes of a cell. */
export const nextKind = (kind: number) => (kind === EMPTY ? SUN : kind === SUN ? MOON : EMPTY)

/** Cells that break a rule together, and the sign they break. */
export interface Conflict {
  cells: number[]
  sign?: Sign
}

export function conflictsIn({ signs }: DuskClues, cells: readonly number[]): Conflict[] {
  const broken = signs.filter(({ a, b, same }) => cells[a] !== EMPTY && cells[b] !== EMPTY && (cells[a] === cells[b]) !== same)
  return [
    ...broken.map((sign) => ({ cells: [sign.a, sign.b], sign })),
    ...lines.flatMap((line) => {
      const runs = line.flatMap((cell, i) => {
        const run = line.slice(i, i + 3)
        return run.length === 3 && cells[cell] !== EMPTY && run.every((other) => cells[other] === cells[cell]) ? [{ cells: run }] : []
      })
      const crowds = [SUN, MOON].map((kind) => line.filter((cell) => cells[cell] === kind)).filter((crowd) => crowd.length > HALF)
      return [...runs, ...crowds.map((crowd) => ({ cells: crowd }))]
    }),
  ]
}

/** A full board that breaks no rule is the solution, there is only one. */
export const isSolved = (clues: DuskClues, { cells }: DuskState) => !cells.includes(EMPTY) && !conflictsIn(clues, cells).length

/** One per cell that was touched, filled or not. The second number changes with every visit, see `visits`. */
export const strokesOf = ({ visits }: DuskState) => visits.flatMap((visit, cell) => (visit ? [[cell, cell + visits.length * visit]] : []))
