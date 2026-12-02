import { describe, expect, it } from 'vitest'
import { draw, dropsOf, freshInk } from './ink'

const cells = (n: number) => Array.from({ length: n }, (_, i) => i)
/** Drops spent by drawing through these lines, one change after the other. */
const drops = (...lines: number[][]) => {
  let ink = freshInk()
  for (let i = 1; i < lines.length; i++) ink = draw(ink, lines[i - 1]!, lines[i]!)
  return dropsOf(ink)
}

describe('ink', () => {
  it('charges cells drawn again, not cells drawn instead', () => {
    expect(drops([], cells(3), [0], cells(3))).toBe(2)
    expect(drops([], cells(3), [0], [0, 3, 4])).toBe(0)
  })

  it('charges one long correction less than many short ones', () => {
    expect(drops([], cells(10), [0], cells(10))).toBe(3)
    expect(drops([], cells(10), [0], cells(5), cells(10))).toBe(3)
    expect(drops([], cells(10), cells(6), cells(10), cells(6), cells(10))).toBe(4)
  })

  it('forgives a wobble of one cell', () => {
    expect(drops([], cells(3), cells(2), cells(3))).toBe(0)
    expect(drops([], cells(10), [0], cells(9), cells(8), cells(10))).toBe(3)
  })
})
