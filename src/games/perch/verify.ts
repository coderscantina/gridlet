import { isIntList } from '@/lib/ints'
import type { PerchPuzzle } from './generator'
import { clash } from './rules'

/** One bird per row, none in each other's way. */
export function verifyPerch(puzzle: PerchPuzzle, { birds }: { birds?: unknown }): boolean {
  return (
    isIntList(birds) &&
    new Set(birds).size === puzzle.size &&
    birds.length === puzzle.size &&
    birds.every((bird) => bird >= 0 && bird < puzzle.areas.length && !birds.some((other) => clash(puzzle, bird, other)))
  )
}
