import { ArrowsPointingInIcon } from '@heroicons/vue/20/solid'
import { defineGame } from '@/core/types'
import FuseBoard from './FuseBoard.vue'
import { generateFuse, type FusePuzzle } from './generator'
import { countPieces, replay, solve, type Move } from './rules'

export interface FuseState {
  moves: Move[]
}

export const fuse = defineGame<'fuse', FusePuzzle, FuseState>({
  id: 'fuse',
  icon: ArrowsPointingInIcon,
  accent: ['#38bdf8', '#818cf8'],
  board: FuseBoard,
  generate: generateFuse,
  initialState: () => ({ moves: [] }),
  isSolved: (p, s) => countPieces(replay(p.cells, s.moves).cells) === 1,
  progress: (p, s) => s.moves.length / p.solution.length,
  strokes: (_, s) => s.moves.map((_, i) => [i]),
  /** The next move of a solution, first stepping back over moves that lead nowhere (or can't be shown to lead anywhere). */
  hint(p, s) {
    for (let kept = s.moves.length; kept >= 0; kept--) {
      const moves = s.moves.slice(0, kept)
      const outlook = solve(p.size, replay(p.cells, moves).cells, p.solution, kept ? 200_000 : Infinity)
      if (outlook.status === 'solvable') return outlook.moves.length ? { moves: [...moves, outlook.moves[0]!] } : null
    }
    return null
  },
})
