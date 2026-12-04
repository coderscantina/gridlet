import type { FloatPuzzle } from './generator'
import { EMPTY, openOptions, put, type FloatState } from './rules'

/** Puts a wrong cell right, or fills the one that has the fewest other ways to go. */
export function nextHint({ solution }: FloatPuzzle, state: FloatState): FloatState | null {
  const wrong = state.cells.findIndex((digit, cell) => digit !== EMPTY && digit !== solution[cell])
  if (wrong >= 0) return put(state, wrong, solution[wrong]!, false)
  const options = openOptions(state.cells)
  const rivals = (group: number) => options.filter(({ settles }) => settles.includes(group)).length
  const [easiest] = options
    .filter(({ cell, digit }) => solution[cell] === digit)
    .map(({ cell, settles }) => ({ cell, rivals: Math.min(...settles.map(rivals)) }))
    .sort((a, b) => a.rivals - b.rivals)
  return easiest ? put(state, easiest.cell, solution[easiest.cell]!, false) : null
}
