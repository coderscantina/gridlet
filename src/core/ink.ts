/**
 * Ink: drawing cells again uses up a small reserve. Running dry ends nothing, the line just turns to chalk.
 * No Vue in here, the API imports it.
 */

/** Drops to spend on redraws, for a board with this many cells. */
export const reserveOf = (cells: number) => Math.round(cells / 3)

export interface Ink {
  /** Every cell drawn so far, also those no longer on the line. */
  drawn: number[]
  /** Drops spent on earlier corrections. */
  spent: number
  /** Cells drawn again since the line last went back. */
  redrawn: number
  /** The line went back, so the next cells start a new correction. */
  back: boolean
  /** The cell the finger just backed off. Drawing it again in the same gesture is free, fingers wobble. */
  slip: number | null
}

export const freshInk = (drawn: number[] = []): Ink => ({ drawn, spent: 0, redrawn: 0, back: false, slip: null })

/** A long correction costs little more than a short one: 1 cell a drop, 4 cells two, 9 cells three. */
const costOf = (cells: number) => Math.ceil(Math.sqrt(cells))

export const dropsOf = (ink: Ink) => ink.spent + costOf(ink.redrawn)

/** Books a change the player drew, from the cells on the line before to those after. */
export function draw(ink: Ink, before: number[], after: number[]): Ink {
  const added = after.filter((cell) => !before.includes(cell))
  const removed = before.filter((cell) => !after.includes(cell))
  if (!added.length) return { ...ink, back: ink.back || removed.length > 0, slip: removed.length === 1 ? removed[0]! : null }
  const wobbled = ink.slip !== null && added.includes(ink.slip)
  const corrects = removed.length > 0 || (ink.back && !wobbled)
  const again = added.filter((cell) => cell !== ink.slip && ink.drawn.includes(cell)).length
  return {
    drawn: [...new Set([...ink.drawn, ...added])],
    spent: corrects ? dropsOf(ink) : ink.spent,
    redrawn: corrects ? again : ink.redrawn + again,
    back: false,
    slip: null,
  }
}
