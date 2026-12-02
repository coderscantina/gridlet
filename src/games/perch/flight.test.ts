import { expect, test } from 'vitest'
import { circle, flyIn, flyOff } from './flight'

test.each([0, 3, 7])('a bird starts outside the board, lands on its perch in column %i, and leaves the board again', (col) => {
  const start = flyIn(col, 8).poses[0]!
  const end = flyIn(col, 8).poses.at(-1)!
  const gone = flyOff(col, 8).poses.at(-1)!
  const outside = (x: number) => col + x < 0 || col + x > 7
  expect(outside(start.x)).toBe(true)
  expect(Math.hypot(end.x, end.y, end.turn)).toBeCloseTo(0)
  expect(outside(gone.x)).toBe(true)
})

test('the lap begins and ends on the perches, and keeps the birds apart', () => {
  const perches = [0, 2, 4, 1, 3].map((col, row) => ({ x: col + 0.5, y: row + 0.5 }))
  const at = circle(perches, 5)
  for (const t of [0, 1]) for (const pose of at(t)) expect(Math.hypot(pose.x, pose.y, pose.turn)).toBeCloseTo(0)
  const places = at(0.5).map((pose, i) => ({ x: perches[i]!.x + pose.x, y: perches[i]!.y + pose.y }))
  for (const a of places) for (const b of places) if (a !== b) expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(1)
})
