import { expect, test } from 'vitest'
import { load, simulate } from './debris'

/** Not random, but uneven enough for a pile. */
const fixed = () => {
  let seed = 7
  return () => (seed = (seed * 16807) % 2147483647) / 2147483647
}

test.each([
  ['in the middle', 2.5, 2.5],
  ['in a corner', 0.5, 4.5],
])('every piece comes out once and lies upright on the board, from a tile %s', (_, x, y) => {
  const chunks = load(16, x, y, 0.4, fixed())
  const out: number[] = []
  const run = simulate(chunks, 5, undefined, (i) => out.push(i))
  while (run(1 / 60));

  expect(out).toEqual(chunks.map((_, i) => i))
  for (const c of chunks) {
    expect(c.x).toBeGreaterThan(0.3)
    expect(c.x).toBeLessThan(4.7)
    expect(c.y).toBeGreaterThan(0)
    expect(c.y).toBeLessThan(4.7)
    expect(Math.abs(Math.sin(c.turn * 2))).toBeLessThan(1e-6)
  }
})

test('the pile comes to rest by itself, well before anyone gets impatient', () => {
  const run = simulate(load(16, 2.5, 2.5, 0.4, fixed()), 5)
  let time = 0
  while (run(1 / 60)) time += 1 / 60
  expect(time).toBeLessThan(3.5)
})
