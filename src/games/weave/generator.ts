import { hamiltonianPath } from '@/lib/grid'
import { mulberry32, pick, randInt, shuffle, type Rng } from '@/lib/random'
import type { Difficulty } from '@/core/types'
import { themes } from './words'

export interface WeaveWord {
  word: string
  /** The intended cells, first letter first. Any other path spelling the word counts too. */
  cells: number[]
}

export interface WeavePuzzle {
  rows: number
  cols: number
  theme: string
  /** One letter per cell; an empty string marks a blank cell no word passes through. */
  letters: string[]
  words: WeaveWord[]
}

const levels: Record<Difficulty, { rows: number; cols: number; words: [number, number]; blanks: [number, number] }> = {
  easy: { rows: 4, cols: 5, words: [3, 4], blanks: [0, 3] },
  medium: { rows: 5, cols: 5, words: [4, 5], blanks: [2, 5] },
  hard: { rows: 6, cols: 6, words: [5, 7], blanks: [3, 6] },
}

/** Splits blanks into one or two runs, so they read as small walls rather than scattered holes. */
function blankRuns(rng: Rng, total: number): number[] {
  if (total < 4 || rng() < 0.5) return total ? [total] : []
  const first = randInt(rng, 2, total - 2)
  return [first, total - first]
}

/** Whether two words can share a puzzle: neither may hide inside the other, or one trace would read as both. */
const compatible = (a: string, b: string) => !a.includes(b) && !b.includes(a)

/** Random subset of compatible words whose lengths add up exactly to the grid area. */
function chooseWords(rng: Rng, pool: readonly string[], area: number, [min, max]: [number, number]): string[] | null {
  const words = shuffle(rng, pool)
  const chosen: string[] = []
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
  return search(0, area) ? chosen : null
}

/**
 * One random path through the whole grid, cut into word-sized pieces with a few blank runs in
 * between. Every letter belongs to exactly one word, and blanks force words to bend around them.
 */
export function generateWeave(seed: number, difficulty: Difficulty): WeavePuzzle {
  const rng = mulberry32(seed)
  const { rows, cols, words: count, blanks } = levels[difficulty]
  const area = rows * cols

  for (;;) {
    const theme = pick(rng, themes)
    const blankCount = randInt(rng, ...blanks)
    const chosen = chooseWords(rng, theme.words, area - blankCount, count)
    if (!chosen) continue
    const pieces: (string | number)[] = [...chosen]
    for (const run of blankRuns(rng, blankCount)) pieces.splice(randInt(rng, 0, pieces.length), 0, run)

    const path = hamiltonianPath({ rows, cols }, rng)
    const letters = Array<string>(area).fill('')
    const words: WeaveWord[] = []
    let offset = 0
    for (const piece of pieces) {
      const length = typeof piece === 'number' ? piece : piece.length
      const segment = path.slice(offset, offset + length)
      offset += length
      if (typeof piece === 'number') continue
      const cells = rng() < 0.5 ? segment.reverse() : segment
      cells.forEach((cell, i) => (letters[cell] = piece[i]!))
      words.push({ word: piece, cells })
    }
    words.sort((a, b) => a.word.length - b.word.length || a.word.localeCompare(b.word))
    return { rows, cols, theme: theme.title, letters, words }
  }
}
