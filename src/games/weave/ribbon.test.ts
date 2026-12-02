import { expect, test } from 'vitest'
import { ribbonPath } from './ribbon'

const line = [
  { x: 0.5, y: 0.5 },
  { x: 2.5, y: 0.5 },
  { x: 2.5, y: 2.5 },
]
const right = (path: string) => Math.max(...path.match(/-?[\d.]+ -?[\d.]+/g)!.map((pair) => Number(pair.split(' ')[0])))

test('the ribbon is only as long as it reaches', () => {
  const beads = [1, 1, 1, 1, 1]
  expect(right(ribbonPath(line, 1, beads))).toBeGreaterThan(1.7)
  expect(right(ribbonPath(line, 1, beads))).toBeLessThan(2)
  expect(right(ribbonPath(line, 4, beads))).toBeLessThan(3)
})

test('one letter, no length and a wild swing still make a shape', () => {
  for (const path of [ribbonPath(line.slice(0, 1), 0, [1]), ribbonPath(line, 0, []), ribbonPath(line, 4, [2, -3, 1, 1, 1], 0.2, 3)])
    expect(path).not.toMatch(/NaN|Infinity/)
})
