import type { FusePuzzle } from './generator'
import { fused, legalMoves, solve, type Move } from './rules'

/** Looking at every third board of the known solution says nearly as much as looking at all of them. */
const EVERY = 3
/** Boards searched beyond the moves left to see whether a wrong move can still be saved. More hardly changes the result. */
const EXTRA = 16

/**
 * How many moves of a solution would go wrong for someone who picks them blindly: the share of the moves on offer
 * that lose, summed over the steps.
 */
export function rateFuse({ size, cells, solution }: FusePuzzle): number {
  let board = cells
  let losing = 0
  let looked = 0
  const after = ({ from, to }: Move) => board.with(to, fused(board[from]!, board[to]!)).with(from, 0)
  solution.forEach((best, i) => {
    if (i % EVERY === 0) {
      const rest = solution.slice(i + 1)
      const moves = legalMoves(size, board)
      losing += moves.filter((move) => solve(size, after(move), rest, rest.length + EXTRA).status !== 'solvable').length / moves.length
      looked++
    }
    board = after(best)
  })
  return (losing / looked) * solution.length
}
