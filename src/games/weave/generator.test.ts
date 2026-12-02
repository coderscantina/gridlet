import { describe, expect, it } from 'vitest'
import { difficulties } from '@/core/types'
import { isAdjacent } from '@/lib/grid'
import { generateWeave } from './generator'
import { themes } from './words'

describe('generateWeave', () => {
  it('is deterministic per seed', () => {
    expect(generateWeave(3, 'medium')).toEqual(generateWeave(3, 'medium'))
  })

  it.each(difficulties)('spells every word along a connected path, leaving only blanks free on %s', (difficulty) => {
    for (let seed = 1; seed <= 12; seed++) {
      const { cols, letters, words } = generateWeave(seed, difficulty)
      const used = new Set(words.flatMap((w) => w.cells))
      expect(used.size).toBe(words.reduce((sum, w) => sum + w.word.length, 0))
      letters.forEach((letter, cell) => expect(used.has(cell)).toBe(letter !== ''))
      for (const { word, cells } of words) {
        expect(cells.map((c) => letters[c]).join('')).toBe(word)
        cells.slice(1).forEach((cell, i) => expect(isAdjacent(cols, cells[i]!, cell)).toBe(true))
      }
    }
  })

  it('uses only uppercase words without duplicates per theme', () => {
    for (const { words } of themes) {
      expect(new Set(words).size).toBe(words.length)
      for (const word of words) expect(word).toMatch(/^[A-Z]{3,8}$/)
    }
  })

  it('never pairs a word with another word hidden inside it', () => {
    for (let seed = 1; seed <= 60; seed++) {
      const words = generateWeave(seed, 'hard').words.map((w) => w.word)
      for (const a of words) for (const b of words) if (a !== b) expect(a.includes(b)).toBe(false)
    }
  })
})
