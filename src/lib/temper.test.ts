import { expect, test } from 'vitest'
import { BLAZE_AFTER, createTemper, PATIENCE, type Outburst } from './temper'

const FRAME = 1 / 60

function wait(temper: ReturnType<typeof createTemper>, seconds: number) {
  const outbursts: Outburst[] = []
  for (let t = 0; t < seconds; t += FRAME) outbursts.push(...temper.step(FRAME).outbursts)
  return outbursts
}

test('a tap leaves the flame calm', () => {
  const temper = createTemper()
  temper.hold()
  expect(wait(temper, 0.1)).toEqual([])
  expect(temper.release()).toBe(false)
  expect(wait(temper, 3)).toEqual([])
})

test('holding makes it growl, erupt once, and burn blue once', () => {
  const temper = createTemper()
  temper.hold()
  expect(new Set(wait(temper, PATIENCE - 0.1))).toEqual(new Set(['growl']))
  const angry = wait(temper, BLAZE_AFTER)
  expect(angry.filter((o) => o !== 'growl')).toEqual(['erupt'])
  expect(temper.rage).toBeGreaterThan(0.9)
  expect(temper.fury).toBeLessThan(0.5)
  expect(wait(temper, 3).filter((o) => o !== 'growl')).toEqual(['blaze'])
  expect(temper.fury).toBeGreaterThan(0.9)
})

test('let go in anger it sulks, flares up twice, and is calm again', () => {
  const temper = createTemper()
  temper.hold()
  wait(temper, PATIENCE + 0.5)
  expect(temper.release()).toBe(true)
  expect(temper.step(FRAME).swell).toBeLessThan(1)
  expect(wait(temper, 4)).toEqual(['flare', 'flare'])
  expect(temper.step(FRAME).swell).toBe(1)
  expect(temper.rage).toBeLessThan(0.01)
})
