import { PuzzlePieceIcon } from '@heroicons/vue/20/solid'
import { defineGame } from '@/core/types'
import PackBoard from './PackBoard.vue'
import { generatePack, type PackPuzzle } from './generator'
import { cellsAt, nextHint, owners, type PackState } from './rules'

const covered = (puzzle: PackPuzzle, state: PackState) => owners(puzzle, state).filter((piece) => piece !== null).length

export const pack = defineGame<'pack', PackPuzzle, PackState>({
  id: 'pack',
  icon: PuzzlePieceIcon,
  accent: ['#fde047', '#4ade80'],
  board: PackBoard,
  generate: generatePack,
  initialState: (p) => ({ at: p.pieces.map(() => null) }),
  isSolved: (p, s) => covered(p, s) === p.size ** 2,
  progress: (p, s) => covered(p, s) / p.size ** 2,
  strokes: (p, s) => s.at.flatMap((spot, i) => (spot === null ? [] : [cellsAt(p.size, p.pieces[i]!, spot)!])),
  hint: nextHint,
})
