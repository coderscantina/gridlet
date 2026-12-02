import { expect, test } from 'vitest'
import { pull } from './motion'

const settle = (dt: number) => {
  const spring = { value: 0, velocity: 0 }
  let peak = 0
  for (let t = 0; t < 5; t += dt) {
    if (!pull(spring, 1, dt, 500, 18)) return { value: spring.value, peak, t }
    peak = Math.max(peak, spring.value)
  }
  return null
}

test('a spring overshoots, then rests exactly on its target', () => {
  const result = settle(1 / 60)!
  expect(result.value).toBe(1)
  expect(result.peak).toBeGreaterThan(1.1)
  expect(result.t).toBeLessThan(1.5)
})

test('a spring stays stable when frames are slow', () => {
  expect(settle(0.05)!.peak).toBeLessThan(2)
})
