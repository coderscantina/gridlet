import { describe, expect, it } from 'vitest'
import { reach } from './rules'

// 4×4, cells numbered row by row. The blocker covers 2, 3, 6 and 7, the top right corner.
const blocker = { r: 0, c: 2, h: 2, w: 2 }

describe('reach', () => {
  it('follows the finger when nothing is in the way', () => {
    expect(reach(0, 15, [], 4)).toBe(15)
  })

  it('stops at the edge of a placed rect', () => {
    expect(reach(0, 3, [blocker], 4)).toBe(1)
  })

  it('gets as close to the finger as the free cells allow', () => {
    expect(reach(4, 15, [blocker], 4)).toBe(13)
    expect(reach(15, 4, [blocker], 4)).toBe(8)
  })

  it('stays on the start cell when boxed in', () => {
    expect(reach(1, 2, [blocker], 4)).toBe(1)
  })
})
