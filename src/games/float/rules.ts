import { colOf, rowOf } from '@/lib/grid'

export const SIZE = 6
export const BOX = { rows: 2, cols: 3 } as const

export const EMPTY = 0
export const digits = [1, 2, 3, 4, 5, 6] as const

export interface FloatState {
  /** The digit in each cell, or `EMPTY`. */
  cells: number[]
  /** The digits the player noted in each cell, as bits. */
  notes: number[]
  /**
   * How often the player went to each cell to change it. Trying digits in a cell is one visit and free. Coming back to a
   * cell that was filled is another, and costs ink. Filling an empty one isn't.
   */
  visits: number[]
  /** The cell of the running visit. */
  last: number | null
}

const positions = digits.map((_, i) => i)
export const allCells: readonly number[] = Array.from({ length: SIZE * SIZE }, (_, cell) => cell)
export const boxOf = (cell: number) => Math.floor(rowOf(cell, SIZE) / BOX.rows) * BOX.rows + Math.floor(colOf(cell, SIZE) / BOX.cols)

/** The cells of every row, then of every column, then of every box. */
export const units: readonly (readonly number[])[] = [
  ...positions.map((row) => allCells.filter((cell) => rowOf(cell, SIZE) === row)),
  ...positions.map((col) => allCells.filter((cell) => colOf(cell, SIZE) === col)),
  ...positions.map((box) => allCells.filter((cell) => boxOf(cell) === box)),
]
/** The row, the column and the box of each cell. */
export const unitsOf: readonly (readonly (readonly number[])[])[] = allCells.map((cell) => units.filter((unit) => unit.includes(cell)))
/** The cells that can't have the same digit as a cell. */
export const peersOf: readonly (readonly number[])[] = allCells.map((cell) =>
  allCells.filter((other) => other !== cell && unitsOf[cell]!.some((unit) => unit.includes(other))),
)

/** The cells in the way of a digit. */
export const blockers = (cells: readonly number[], cell: number, digit: number) => peersOf[cell]!.filter((peer) => cells[peer] === digit)

/** A digit that still fits a cell, with the four things it would settle: the cell, and the digit in its row, column and box. */
export interface Option {
  cell: number
  digit: number
  settles: number[]
}

export const openOptions = (cells: readonly number[]): Option[] =>
  allCells.flatMap((cell) =>
    cells[cell] === EMPTY
      ? digits.flatMap((digit) =>
          blockers(cells, cell, digit).length
            ? []
            : [
                {
                  cell,
                  digit,
                  settles: [
                    cell,
                    ...[rowOf(cell, SIZE), SIZE + colOf(cell, SIZE), 2 * SIZE + boxOf(cell)].map(
                      (unit) => (unit + SIZE) * SIZE + digit - 1,
                    ),
                  ],
                },
              ],
        )
      : [],
  )

export const initialState = ({ givens }: { givens: number[] }): FloatState => ({
  cells: givens,
  notes: givens.map(() => 0),
  visits: givens.map(() => 0),
  last: null,
})

/** Sets a cell. `visiting` stays on it, so the next change is still part of the same visit. */
export const put = ({ cells, notes, visits, last }: FloatState, cell: number, digit: number, visiting = true): FloatState => ({
  cells: cells.with(cell, digit),
  notes,
  visits: visits[cell] && (cell === last || cells[cell] === EMPTY) ? visits : visits.with(cell, visits[cell]! + 1),
  last: visiting ? cell : null,
})

export const isNoted = ({ notes }: FloatState, cell: number, digit: number) => Boolean(notes[cell]! & (1 << digit))

/** Adds or removes a note. Ends the visit, so every note can be undone by itself. */
export const note = (state: FloatState, cell: number, digit: number): FloatState => ({
  ...state,
  notes: state.notes.with(cell, state.notes[cell]! ^ (1 << digit)),
  last: null,
})

/** Equal digits in a row, column or box. */
export interface Conflict {
  unit: readonly number[]
  cells: number[]
}

export const conflictsIn = (cells: readonly number[]): Conflict[] =>
  units.flatMap((unit) =>
    digits.flatMap((digit) => {
      const same = unit.filter((cell) => cells[cell] === digit)
      return same.length > 1 ? [{ unit, cells: same }] : []
    }),
  )

/** A full board that breaks no rule is the solution, there is only one. */
export const isSolved = ({ cells }: FloatState) => !cells.includes(EMPTY) && !conflictsIn(cells).length

/** One per cell that was touched, filled or not. The second number changes with every visit, see `visits`. */
export const strokesOf = ({ visits }: FloatState) => visits.flatMap((visit, cell) => (visit ? [[cell, cell + visits.length * visit]] : []))
