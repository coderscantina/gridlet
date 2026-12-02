import { describe, expect, it } from 'vitest'
import { draw, drawHint, dropsOf, freshInk, inkReserve, inkSpent, type Stroke } from './ink'

const cells = (n: number) => Array.from({ length: n }, (_, i) => [i])
/** Drops spent by drawing through these lines, one change after the other. */
const drops = (...lines: Stroke[][]) => {
  let ink = freshInk()
  for (let i = 1; i < lines.length; i++) ink = draw(ink, lines[i - 1]!, lines[i]!)
  return dropsOf(ink)
}

describe('ink', () => {
  it('charges cells drawn again, not cells drawn instead', () => {
    expect(drops([], cells(3), cells(1), cells(3))).toBe(2)
    expect(drops([], cells(3), cells(1), [[0], [3], [4]])).toBe(0)
  })

  it('charges one long correction less than many short ones', () => {
    expect(drops([], cells(10), cells(1), cells(10))).toBe(3)
    expect(drops([], cells(10), cells(1), cells(5), cells(10))).toBe(3)
    expect(drops([], cells(10), cells(6), cells(10), cells(6), cells(10))).toBe(4)
  })

  it('charges a replaced rectangle or word once, whatever its size', () => {
    expect(drops([], [[0, 1, 2]], [[0, 1, 2, 3, 4, 5]])).toBe(1)
    expect(drops([], [[0, 1]], [], [[2, 3]])).toBe(0)
  })

  it('makes a hint dearer than a long correction, and runs dry after two to four', () => {
    expect(inkSpent(1, 0)).toBeGreaterThan(drops([], cells(16), [], cells(16)))
    expect(Object.values(inkReserve).map((reserve) => Math.ceil(reserve / inkSpent(1, 0)))).toEqual([2, 3, 4])
  })

  it('charges no correction for what a hint draws, but a new one for what it took back', () => {
    const corrected = draw(draw(draw(freshInk(), [], cells(5)), cells(5), cells(1)), cells(1), cells(5))
    expect(dropsOf(corrected)).toBe(2)
    const hinted = drawHint(corrected, cells(5), cells(2))
    expect(dropsOf(hinted)).toBe(2)
    expect(dropsOf(draw(hinted, cells(2), cells(5)))).toBe(4)
  })

  it('forgives a wobble of one cell', () => {
    expect(drops([], cells(3), cells(2), cells(3))).toBe(0)
    expect(drops([], cells(10), cells(1), cells(9), cells(8), cells(10))).toBe(3)
  })
})
