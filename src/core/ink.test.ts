import { describe, expect, it } from 'vitest'
import { draw, gradeOf, type Ink } from './ink'

/** Draws through these lines, one change after the other. */
const drops = (...lines: number[][]) => {
  let ink: Ink = { drawn: [], redraws: 0, slip: null }
  for (let i = 1; i < lines.length; i++) ink = draw(ink, lines[i - 1]!, lines[i]!)
  return ink.redraws
}

describe('draw', () => {
  it('charges cells drawn again, not cells drawn instead', () => {
    expect(drops([], [0, 1, 2, 3], [0], [0, 1, 2])).toBe(2)
    expect(drops([], [0, 1, 2], [0], [0, 3, 4])).toBe(0)
  })

  it('forgives a wobble of one cell', () => {
    expect(drops([], [0, 1, 2], [0, 1], [0, 1, 2])).toBe(0)
  })

  it('charges the rest when the finger went back further', () => {
    expect(drops([], [0, 1, 2], [0, 1], [0], [0, 1], [0, 1, 2])).toBe(1)
  })
})

it('grades by the reserve', () => {
  expect([0, 1, 8, 9].map((redraws) => gradeOf(25, redraws))).toEqual(['stroke', 'ink', 'ink', 'chalk'])
})
