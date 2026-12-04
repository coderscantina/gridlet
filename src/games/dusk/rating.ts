import { nextStep } from './deduce'
import { EMPTY, type DuskClues } from './rules'

/**
 * How much reasoning a board takes. A step at a glance counts more the fewer of them there are to spot, one that
 * needs a whole line thought through counts by the line's open cells. `Infinity` when only a guess would help.
 * A finite rating also means there is no second solution.
 */
export function rateDusk(clues: DuskClues): number {
  const cells = [...clues.givens]
  let effort = 0
  for (let left = cells.filter((kind) => kind === EMPTY).length; left;) {
    const step = nextStep(clues, cells)
    if (!step) return Infinity
    const { found, thought } = step
    effort += thought ? thought * 2 : left / (left + found.size * 4)
    for (const [cell, kind] of thought ? found : [...found].slice(0, 1)) {
      cells[cell] = kind
      left--
    }
  }
  return effort
}
