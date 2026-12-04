import { describe, expect, it } from 'vitest'
import { draw, dropsOf, freshInk } from '@/core/ink'
import { generateDusk } from './generator'
import { nextHint } from './hint'
import { conflictsIn, EMPTY, initialState, isSolved, MOON, put, SIZE, strokesOf, SUN, type DuskClues, type DuskState } from './rules'

const board = (row: string) => [...row.padEnd(SIZE * SIZE, '.')].map((c) => (c === 's' ? SUN : c === 'm' ? MOON : EMPTY))
const empty: DuskClues = { givens: board(''), signs: [] }

describe('Dusk rules', () => {
  it('finds three in a row, too many in a line and broken signs', () => {
    expect(conflictsIn(empty, board('ssmssm'))).toEqual([{ cells: [0, 1, 3, 4] }])
    expect(conflictsIn(empty, board('.mmm'))).toEqual([{ cells: [1, 2, 3] }])
    // The end of a row and the start of the next aren't neighbours.
    expect(conflictsIn(empty, board('....sss'))).toEqual([])
    const sign = { a: 0, b: 1, same: false }
    expect(conflictsIn({ ...empty, signs: [sign] }, board('ss'))).toEqual([{ cells: [0, 1], sign }])
    expect(conflictsIn({ ...empty, signs: [sign] }, board('s'))).toEqual([])
  })

  it('charges ink for a cell that is changed later, not for tapping through it', () => {
    let ink = freshInk()
    let state: DuskState = initialState(empty)
    const play = (cell: number, kind: number) => {
      const next = put(state, cell, kind)
      ink = draw(ink, strokesOf(state), strokesOf(next))
      state = next
    }
    for (const kind of [SUN, MOON, EMPTY, SUN, MOON]) play(0, kind)
    play(1, SUN)
    expect(dropsOf(ink)).toBe(0)
    play(0, EMPTY)
    play(2, SUN)
    play(0, SUN)
    expect(dropsOf(ink)).toBe(1)
    play(2, MOON)
    expect(dropsOf(ink)).toBe(2)
  })

  it('hints put a wrong cell right first, then lead to the solution', () => {
    const puzzle = generateDusk(3, 'hard')
    const open = puzzle.givens.indexOf(EMPTY)
    let state = put(initialState(puzzle), open, 1 - puzzle.solution[open]!)
    state = nextHint(puzzle, state)!
    expect(state.cells[open]).toBe(puzzle.solution[open])
    while (!isSolved(puzzle, state)) state = nextHint(puzzle, state)!
    expect(state.cells).toEqual(puzzle.solution)
    expect(nextHint(puzzle, state)).toBeNull()
  })
})
