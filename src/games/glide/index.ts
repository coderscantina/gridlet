import { ChevronDoubleRightIcon } from '@heroicons/vue/20/solid'
import { defineGame } from '@/core/types'
import GlideBoard from './GlideBoard.vue'
import { generateGlide, type GlidePuzzle } from './generator'
import { nextHint, replay, type GlideState } from './rules'

const collected = (puzzle: GlidePuzzle, { moves }: GlideState) => replay(puzzle, moves).collected.size

export const glide = defineGame<'glide', GlidePuzzle, GlideState>({
  id: 'glide',
  icon: ChevronDoubleRightIcon,
  accent: ['#ff8a5c', '#f43f5e'],
  board: GlideBoard,
  generate: generateGlide,
  initialState: () => ({ moves: [] }),
  isSolved: (p, s) => collected(p, s) === p.stars.length,
  progress: (p, s) => collected(p, s) / p.stars.length,
  strokes: (_, s) => s.moves.map((_, i) => [i]),
  hint: nextHint,
})
