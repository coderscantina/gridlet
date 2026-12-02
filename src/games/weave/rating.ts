import { neighbors } from '@/lib/grid'
import type { WeavePuzzle } from './generator'

/** Letters after which a wrong path looks like the word. */
const START = 3

/** Words, their bends, and other places that start like one of them. There is nothing to deduce, only to spot. */
export function rateWeave({ rows, cols, letters, words }: WeavePuzzle): number {
  const starts = (word: string, path: number[]): number => {
    if (letters[path.at(-1)!] !== word[path.length - 1]) return 0
    if (path.length === START) return 1
    return neighbors({ rows, cols }, path.at(-1)!).reduce((sum, cell) => sum + (path.includes(cell) ? 0 : starts(word, [...path, cell])), 0)
  }
  return words.reduce((sum, { word, cells }) => {
    const bends = cells.filter((cell, i) => i > 1 && cell - cells[i - 1]! !== cells[i - 1]! - cells[i - 2]!).length
    const elsewhere = letters.reduce((n, _, cell) => n + starts(word, [cell]), 0) - 1
    return sum + 1 + bends + elsewhere
  }, 0)
}
