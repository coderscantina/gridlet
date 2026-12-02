import type { Component } from 'vue'
import type { Stroke } from './ink'

export const difficulties = ['easy', 'medium', 'hard'] as const
export type Difficulty = (typeof difficulties)[number]

export type Mode = 'daily' | 'train'

/**
 * Everything the shell needs to run a game. Puzzle (P) and state (S) are plain data,
 * so they can be cloned for undo and persisted for an unfinished daily.
 * State updates are immutable: boards emit new objects, never mutate.
 */
export interface GameDefinition<Id extends string = string, P = unknown, S = unknown> {
  id: Id
  icon: Component
  /** Two colors for gradients, as CSS color values. */
  accent: readonly [string, string]
  /** Board component. Props: puzzle, state, solved. Emits: see `BoardEmits`. */
  board: Component
  /** `day` is set for a daily, for games whose puzzles depend on the calendar and not only on the seed. */
  generate(seed: number, difficulty: Difficulty, day?: string): P
  initialState(puzzle: P): S
  isSolved(puzzle: P, state: S): boolean
  /** 0..1, drives the progress bar. */
  progress(puzzle: P, state: S): number
  /** Next state after one hint, or null if there is nothing to reveal. */
  hint(puzzle: P, state: S): S | null
  /** What the player has on the board, for the ink that corrections cost. */
  strokes(puzzle: P, state: S): Stroke[]
}

export const defineGame = <const Id extends string, P, S>(game: GameDefinition<Id, P, S>) => game

export interface BoardProps<P, S> {
  puzzle: P
  state: S
  solved: boolean
  /** Out of ink. */
  dry: boolean
}

export interface BoardEmits<S> {
  'update:state': [state: S]
  /** Fired before the first change of a gesture, so the shell can store an undo point. */
  checkpoint: []
  /** The player wasted a stroke, see `spill` in `ink.ts`. */
  spill: []
  /**
   * The board is solved, and the confetti should start from this element instead of the middle of the board.
   * `hold` is how long the result waits after that, in ms, for a board that has more to show.
   */
  finale: [from: Element, hold?: number]
}
