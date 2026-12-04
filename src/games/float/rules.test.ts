import { describe, expect, it } from 'vitest'
import { draw, dropsOf, freshInk } from '@/core/ink'
import { generateFloat } from './generator'
import { nextHint } from './hint'
import { conflictsIn, EMPTY, initialState, isNoted, isSolved, note, put, SIZE, strokesOf, units, type FloatState } from './rules'

const board = (rows: string) => [...rows.replaceAll(' ', '').padEnd(SIZE * SIZE, '.')].map((c) => Number(c) || EMPTY)
const empty = { givens: board('') }

describe('Float rules', () => {
  it('finds a digit that is there twice in a row, a column or a box', () => {
    expect(conflictsIn(board('3....3'))).toEqual([{ unit: units[0], cells: [0, 5] }])
    expect(conflictsIn(board('3..... ...... 3.....'))).toEqual([{ unit: units[SIZE], cells: [0, 12] }])
    // A box is two rows high and three columns wide.
    expect(conflictsIn(board('3..... ..3...'))).toEqual([{ unit: units[2 * SIZE], cells: [0, 8] }])
    expect(conflictsIn(board('3..... ...3..'))).toEqual([])
  })

  it('charges ink for a cell that is changed later, not for trying digits in it or for notes', () => {
    let ink = freshInk()
    let state: FloatState = initialState(empty)
    const play = (next: FloatState) => {
      ink = draw(ink, strokesOf(state), strokesOf(next))
      state = next
    }
    for (const digit of [1, 2, EMPTY, 3]) play(put(state, 0, digit))
    play(note(state, 1, 4))
    play(note(state, 1, 5))
    play(put(state, 1, 5))
    expect(dropsOf(ink)).toBe(0)
    play(put(state, 0, 2))
    expect(dropsOf(ink)).toBe(1)
  })

  it('takes a note away when it is made again', () => {
    const noted = note(initialState(empty), 7, 4)
    expect(isNoted(noted, 7, 4)).toBe(true)
    expect(isNoted(noted, 7, 5)).toBe(false)
    expect(isNoted(note(noted, 7, 4), 7, 4)).toBe(false)
  })

  it('hints put a wrong cell right first, then lead to the solution', () => {
    const puzzle = generateFloat(3, 'hard')
    const open = puzzle.givens.indexOf(EMPTY)
    let state = put(initialState(puzzle), open, (puzzle.solution[open]! % SIZE) + 1)
    state = nextHint(puzzle, state)!
    expect(state.cells[open]).toBe(puzzle.solution[open])
    while (!isSolved(state)) state = nextHint(puzzle, state)!
    expect(state.cells).toEqual(puzzle.solution)
    expect(nextHint(puzzle, state)).toBeNull()
  })
})
