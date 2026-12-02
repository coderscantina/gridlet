import { expect, test } from 'vitest'
import { sheetPath, sheets, spine, standing, walkBack } from './flame'

const corner = [
  { x: 0.5, y: 0.5 },
  { x: 2.5, y: 0.5 },
  { x: 2.5, y: 2.5 },
]

test('the flame follows the line back around a corner, no further than its length', () => {
  const points = walkBack(corner, 3)
  expect(points[0]).toEqual({ x: 2.5, y: 2.5 })
  expect(points.at(-1)!.y).toBeCloseTo(0.5, 1)
  expect(points.at(-1)!.x).toBeGreaterThan(1.4)
  expect(points.at(-1)!.x).toBeLessThan(1.7)
})

test('a resting flame stands up', () => {
  const points = spine(corner, 0, 0.8, 0)
  expect(points.at(-1)!.y).toBeLessThan(2.5 - 0.5)
})

test('every sheet is drawable, also on a line of one point', () => {
  for (const line of [corner, corner.slice(0, 1)])
    for (const sheet of sheets) expect(sheetPath(spine(line, 2, 0.6, 1.3), sheet, 1, 1.3)).not.toMatch(/NaN|Infinity/)
})

test('a standing flame has a path per sheet, from the first spark on', () => {
  for (const size of [0.02, 1])
    for (const rage of [0, 0.03, 1]) {
      const { paths } = standing(size, 1.3, rage, rage)
      expect(paths).toHaveLength(sheets.length)
      expect(paths.join('')).not.toMatch(/NaN|Infinity/)
    }
})
