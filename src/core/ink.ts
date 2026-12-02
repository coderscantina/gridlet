import type { Difficulty } from './types'

/**
 * Ink: doing something on the board again uses up a small reserve. Running dry ends nothing, the board
 * just turns to chalk. No Vue in here, the API imports it.
 */

/** Drops to spend on corrections and hints. */
export const inkReserve: Record<Difficulty, number> = { easy: 8, medium: 12, hard: 16 }

/** What a hint costs: more than nearly any correction, so thinking again always beats asking. */
const HINT_DROPS = 5

/** All ink a run used. The gauge shows it and the leaderboard ranks by it, so both always agree. */
export const inkSpent = (hints: number, drops: number) => hints * HINT_DROPS + drops

/** What one stroke covers: a cell of a line, a whole rectangle or word, or a move by its position in the game. */
export type Stroke = number[]

export interface Ink {
  /** Everything covered so far, also what is no longer on the board. */
  covered: number[]
  /** Drops spent on earlier corrections. Hints are counted apart, see `inkSpent`. */
  spent: number
  /** Strokes made again since the player last went back. */
  redone: number
  /** The player went back, so the next strokes start a new correction. */
  back: boolean
  /** The cell the finger just backed off. Drawing it again in the same gesture is free, fingers wobble. */
  slip: number | null
}

export const freshInk = (strokes: Stroke[] = []): Ink => ({ covered: strokes.flat(), spent: 0, redone: 0, back: false, slip: null })

/** A long correction costs little more than a short one: 1 stroke a drop, 4 strokes two, 9 strokes three. */
const costOf = (strokes: number) => Math.ceil(Math.sqrt(strokes))

export const dropsOf = (ink: Ink) => ink.spent + costOf(ink.redone)

const cover = (ink: Ink, strokes: Stroke[]) => [...new Set([...ink.covered, ...strokes.flat()])]

const without = (strokes: Stroke[], others: Stroke[]) => {
  const known = new Set(others.map(String))
  return strokes.filter((stroke) => !known.has(String(stroke)))
}

/** Books a change the player made, from the strokes on the board before to those after. */
export function draw(ink: Ink, before: Stroke[], after: Stroke[]): Ink {
  const added = without(after, before)
  const removed = without(before, after)
  if (!added.length) return { ...ink, back: ink.back || removed.length > 0, slip: removed.length === 1 ? removed[0]![0]! : null }
  const isSlip = ([cell]: Stroke) => cell === ink.slip
  const corrects = removed.length > 0 || (ink.back && !added.some(isSlip))
  const again = added.filter((stroke) => !isSlip(stroke) && stroke.some((cell) => ink.covered.includes(cell))).length
  return {
    covered: cover(ink, added),
    spent: corrects ? dropsOf(ink) : ink.spent,
    redone: corrects ? again : ink.redone + again,
    back: false,
    slip: null,
  }
}

/**
 * Strokes a hint made. The hint has its own price, so they cost nothing more, but doing them again will.
 * A hint that takes something back starts a new correction, just like the player going back.
 */
export const drawHint = (ink: Ink, before: Stroke[], after: Stroke[]): Ink => ({
  ...ink,
  covered: cover(ink, after),
  back: ink.back || without(before, after).length > 0,
})

/** Undo and clearing cost nothing by themselves. What follows is a new correction. */
export const goBack = (ink: Ink): Ink => ({ ...ink, back: true, slip: null })

/** A stroke that came to nothing, like a word that isn't one. */
export const spill = (ink: Ink): Ink => ({ ...ink, spent: ink.spent + 1 })
