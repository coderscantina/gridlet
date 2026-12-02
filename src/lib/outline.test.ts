import { describe, expect, it } from 'vitest'
import { outline } from './outline'

const loops = (path: string) => path.split('M').length - 1
const corners = (path: string) => path.split('Q').length - 1

describe('outline', () => {
  it('rounds the corners of a single cell', () => {
    expect(outline([[0, 0]], 0.1, 0.2)).toBe(
      'M0.1 0.3Q0.1 0.1 0.3 0.1L0.7 0.1Q0.9 0.1 0.9 0.3L0.9 0.7Q0.9 0.9 0.7 0.9L0.3 0.9Q0.1 0.9 0.1 0.7Z',
    )
  })

  it('skips corners along a straight side', () => {
    const l = outline(
      [
        [0, 0],
        [1, 0],
        [2, 0],
        [2, 1],
      ],
      0.1,
      0.2,
    )
    expect([loops(l), corners(l)]).toEqual([1, 6])
  })

  it('draws a hole as a loop of its own', () => {
    const ring = [0, 1, 2, 3, 5, 6, 7, 8].map((i) => [Math.floor(i / 3), i % 3] as const)
    const path = outline(ring, 0.1, 0.2)
    expect([loops(path), corners(path)]).toEqual([2, 8])
  })
})
