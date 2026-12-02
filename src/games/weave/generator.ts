import { backbite, neighbors, type GridSize } from '@/lib/grid'
import { daysBetween } from '@/lib/dates'
import { mulberry32, pick, randInt, shuffle, type Rng } from '@/lib/random'
import { isRated, pickRated, type Quality } from '@/core/quality'
import type { Difficulty } from '@/core/types'
import { generateLegacyWeave } from './legacy'
import { rateWeave } from './rating'
import { shapes } from './shapes'
import { kinds, type Theme } from './words'

export interface WeaveWord {
  word: string
  /** The intended cells, first letter first. Any other path spelling the word counts too. */
  cells: number[]
  /** The word that names what links the others. */
  key?: true
}

export interface WeavePuzzle {
  rows: number
  cols: number
  /** A clue to what links the words. */
  theme: string
  /** One letter per cell; an empty string marks a blank cell no word passes through. */
  letters: string[]
  words: WeaveWord[]
}

const levels: Record<Difficulty, { words: [number, number]; letters: [number, number] }> = {
  easy: { words: [3, 4], letters: [17, 20] },
  medium: { words: [4, 5], letters: [20, 23] },
  hard: { words: [5, 7], letters: [30, 33] },
}

/** Dailies have key words, shapes and the theme deck from this day on. Earlier ones keep their puzzles. */
export const VARIED_FROM = '2026-12-07'

/** Every theme once, shuffled within its kind, with each kind spread evenly over the whole deck. */
const deck: Theme[] = kinds
  .flatMap((kind, k) => shuffle(mulberry32(k + 1), kind).map((theme, i) => ({ theme, at: (i + 0.5) / kind.length })))
  .sort((a, b) => a.at - b.at)
  .map(({ theme }) => theme)

/** Dailies go through the deck in order, so a theme returns only after all the others. */
const themeOf = (day: string) => deck[daysBetween(VARIED_FROM, day) % deck.length]!

/** Splits blanks into one or two runs, so they read as small walls rather than scattered holes. */
export function blankRuns(rng: Rng, total: number): number[] {
  if (total < 4 || rng() < 0.5) return total ? [total] : []
  const first = randInt(rng, 2, total - 2)
  return [first, total - first]
}

/** Whether two words can share a puzzle: neither may hide inside the other, or one trace would read as both. */
export const compatible = (a: string, b: string) => !a.includes(b) && !b.includes(a)

/** The key word plus a random choice of words that fit with it and fill exactly `area` cells. */
function chooseWords(rng: Rng, { key, words: pool }: Theme, area: number, [min, max]: [number, number]): string[] | null {
  const words = shuffle(rng, pool)
  const chosen = [key]
  const search = (from: number, left: number): boolean => {
    if (left === 0) return chosen.length >= min
    if (chosen.length >= max) return false
    for (let i = from; i < words.length; i++) {
      const word = words[i]!
      if (word.length > left || !chosen.every((c) => compatible(c, word))) continue
      chosen.push(word)
      if (search(i + 1, left - word.length)) return true
      chosen.pop()
    }
    return false
  }
  return search(0, area - key.length) ? chosen : null
}

/** A path through all of `open`, found by always trying the cell with the fewest ways out first. */
function firstPath(size: GridSize, open: number[]): number[] {
  const free = new Set(open)
  const path: number[] = []
  const exits = (cell: number) => neighbors(size, cell).filter((n) => free.has(n))
  const walk = (cell: number): boolean => {
    free.delete(cell)
    path.push(cell)
    if (
      !free.size ||
      exits(cell)
        .sort((a, b) => exits(a).length - exits(b).length)
        .some(walk)
    )
      return true
    path.pop()
    free.add(cell)
    return false
  }
  open.some(walk)
  return path
}

/**
 * One random path through a whole board shape, cut into word-sized pieces with a few blank runs in
 * between. Every letter belongs to exactly one word, and blanks force words to bend around them.
 */
function buildWeave(seed: number, difficulty: Difficulty, day?: string): WeavePuzzle {
  const rng = mulberry32(seed)
  const level = levels[difficulty]
  const theme = day ? themeOf(day) : pick(rng, deck)

  for (;;) {
    const shape = pick(rng, shapes[difficulty])
    const rows = shape.length
    const cols = shape[0]!.length
    const open = [...shape.join('')].flatMap((c, cell) => (c === '#' ? [cell] : []))
    const letterCount = randInt(rng, level.letters[0], Math.min(level.letters[1], open.length))
    const chosen = chooseWords(rng, theme, letterCount, level.words)
    if (!chosen) continue
    const pieces: (string | number)[] = shuffle(rng, chosen)
    for (const run of blankRuns(rng, open.length - letterCount)) pieces.splice(randInt(rng, 0, pieces.length), 0, run)

    const path = backbite({ rows, cols }, firstPath({ rows, cols }, open), rng)
    const letters = Array<string>(rows * cols).fill('')
    const words: WeaveWord[] = []
    let offset = 0
    for (const piece of pieces) {
      const length = typeof piece === 'number' ? piece : piece.length
      const segment = path.slice(offset, offset + length)
      offset += length
      if (typeof piece === 'number') continue
      const cells = rng() < 0.5 ? segment.reverse() : segment
      cells.forEach((cell, i) => (letters[cell] = piece[i]!))
      words.push({ word: piece, cells, ...(piece === theme.key && { key: true }) })
    }
    // Hints go through the words in order, the key word comes last.
    words.sort((a, b) => Number(!!a.key) - Number(!!b.key) || a.word.length - b.word.length || a.word.localeCompare(b.word))
    return { rows, cols, theme: theme.clue, letters, words }
  }
}

export const weaveQuality: Quality<WeavePuzzle> = {
  build: buildWeave,
  rate: rateWeave,
  bands: { easy: [7, 11], medium: [12, 16], hard: [19, 27] },
  tries: 12,
}

export function generateWeave(seed: number, difficulty: Difficulty, day?: string): WeavePuzzle {
  if (isRated(day)) return pickRated(weaveQuality, seed, difficulty, day)
  return day! < VARIED_FROM ? generateLegacyWeave(seed, difficulty) : buildWeave(seed, difficulty, day)
}
