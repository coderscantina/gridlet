import { describe, expect, it } from 'vitest'
import { difficulties } from '@/core/types'
import { addDays } from '@/lib/dates'
import { isAdjacent } from '@/lib/grid'
import { generateWeave, VARIED_FROM } from './generator'
import { shapes } from './shapes'
import { themes } from './words'

describe('generateWeave', () => {
  it('is deterministic per seed', () => {
    expect(generateWeave(3, 'medium')).toEqual(generateWeave(3, 'medium'))
  })

  it.each(difficulties)('spells every word along a connected path, leaving only blanks free on %s', (difficulty) => {
    for (let seed = 1; seed <= 200; seed++) {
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

  it('has one key word, and hints reach it last', () => {
    for (let seed = 1; seed <= 60; seed++) {
      const { words } = generateWeave(seed, 'medium')
      expect(words.findIndex((w) => w.key)).toBe(words.length - 1)
    }
  })

  it('shows every theme once before one returns', () => {
    const clues = themes.map((_, i) => generateWeave(i, 'medium', addDays(VARIED_FROM, i)).theme)
    expect(new Set(clues).size).toBe(themes.length)
    expect(generateWeave(1, 'medium', addDays(VARIED_FROM, themes.length)).theme).toBe(clues[0])
  })

  it('can fill a board of every difficulty from every theme', () => {
    for (const difficulty of difficulties) {
      themes.forEach((_, i) => expect(generateWeave(i, difficulty, addDays(VARIED_FROM, i)).words.length).toBeGreaterThan(2))
    }
  })

  it('has only rectangular shape drawings that a checkerboard walk can cover', () => {
    for (const rows of Object.values(shapes).flat()) {
      expect(new Set(rows.map((row) => row.length)).size).toBe(1)
      const colors = rows.flatMap((row, r) => [...row].flatMap((c, i) => (c === '#' ? [(r + i) % 2 ? 1 : -1] : [])))
      expect(Math.abs(colors.reduce<number>((sum, c) => sum + c, 0))).toBeLessThan(2)
    }
  })

  it('uses only uppercase words that never contain each other and the key word', () => {
    for (const { key, words } of themes) {
      expect(key).toMatch(/^[A-Z]{4,9}$/)
      expect(new Set(words).size).toBe(words.length)
      for (const word of words) {
        expect(word).toMatch(/^[A-Z]{3,8}$/)
        expect(word.includes(key) || key.includes(word)).toBe(false)
      }
    }
  })

  it('never pairs a word with another word hidden inside it', () => {
    for (let seed = 1; seed <= 60; seed++) {
      const words = generateWeave(seed, 'hard').words.map((w) => w.word)
      for (const a of words) for (const b of words) if (a !== b) expect(a.includes(b)).toBe(false)
    }
  })
})
