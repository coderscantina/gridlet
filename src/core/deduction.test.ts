import { describe, expect, it } from 'vitest'
import { deductionEffort } from './deduction'

describe('deductionEffort', () => {
  it('is lower when there are more places to go on', () => {
    const allAtOnce = [[0], [1], [2]]
    // Each choice takes away one of two options in the next group.
    const oneByOne = [[0, 3], [1, 3], [1, 4], [2, 4], [2]]
    expect(deductionEffort(allAtOnce, 3, 3)).toBe(3)
    expect(deductionEffort(oneByOne, 3, 3)).toBe(4.5)
  })

  it('charges for an option that would block another group, by what it would block', () => {
    const forced = [
      [0, 2],
      [0, 2, 3],
      [1, 3],
    ]
    // Whatever goes into group 0 takes 2 as well, so this one is out.
    const blocker = [1, 2]
    expect(deductionEffort([...forced, blocker], 2, 2)).toBe(deductionEffort(forced, 2, 2) + 2)
  })

  it('is endless when only a guess would help', () => {
    expect(deductionEffort([[0], [0], [1], [1]], 2, 2)).toBe(Infinity)
  })
})
