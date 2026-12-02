import { describe, expect, it } from 'vitest'
import { rateWeave } from './rating'

describe('rateWeave', () => {
  it('counts words, bends, and other places that start like one', () => {
    const board = { rows: 2, cols: 4, theme: '' }
    const straight = { word: 'OTTER', cells: [4, 5, 6, 7, 3] }
    const letters = ['', 'X', 'Y', 'R', 'O', 'T', 'T', 'E']
    expect(rateWeave({ ...board, letters, words: [straight] })).toBe(2)
    // A second T above the first one is another way to start.
    expect(rateWeave({ ...board, letters: letters.with(1, 'T'), words: [straight] })).toBe(3)
  })
})
