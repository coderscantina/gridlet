import { expect, test } from 'vitest'
import { distanceAt, gooPath, timeAt } from './goo'

test('a slide gets faster, and arrives when it says', () => {
  for (const distance of [0, 0.3, 1, 7]) expect(distanceAt(timeAt(distance))).toBeCloseTo(distance, 4)
  expect(timeAt(1)).toBeGreaterThan(timeAt(2) - timeAt(1))
})

test('the puck has a shape however far it is stretched, also at rest', () => {
  for (const x of [0, 0.02, 0.1, 0.4, 1, 3]) expect(gooPath({ x: 2, y: 2 }, { x: 2 - x, y: 2 })).toMatch(/^M[-\d. MCAZ]+Z$/)
})
