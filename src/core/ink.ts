/**
 * Ink: every cell a player draws costs a drop, and taking the line back doesn't refund it. There is a
 * drop for each cell plus a small reserve. Running dry ends nothing, the line just turns to chalk.
 * No Vue in here, the API imports it.
 */

/** Best first. `stroke` means no cell was drawn twice, `ink` that the reserve was enough. */
export const grades = ['stroke', 'ink', 'chalk'] as const
export type Grade = (typeof grades)[number]

/** Drops on top of one per cell. */
export const reserveOf = (cells: number) => Math.round(cells / 3)

export const gradeOf = (cells: number, redraws: number): Grade => (redraws === 0 ? 'stroke' : redraws <= reserveOf(cells) ? 'ink' : 'chalk')

/** Trail's leaderboard counts the grade from this daily on, so nobody's earlier result moves. */
const RANKED_FROM = '2026-12-04'
export const isRankedByInk = (game: string, day: string) => game === 'trail' && day >= RANKED_FROM

export interface Ink {
  /** Every cell drawn so far, also those no longer on the line. */
  drawn: number[]
  redraws: number
  /** The cell the finger just backed off. Drawing it again in the same gesture is free, fingers wobble. */
  slip: number | null
}

/** Books a change the player drew, from the cells on the line before to those after. */
export function draw(ink: Ink, before: number[], after: number[]): Ink {
  const added = after.filter((cell) => !before.includes(cell))
  const removed = before.filter((cell) => !after.includes(cell))
  return {
    drawn: [...new Set([...ink.drawn, ...added])],
    redraws: ink.redraws + added.filter((cell) => cell !== ink.slip && ink.drawn.includes(cell)).length,
    slip: removed.length === 1 && !added.length ? removed[0]! : null,
  }
}
