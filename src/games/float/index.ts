import { HashtagIcon } from '@heroicons/vue/20/solid'
import { defineGame } from '@/core/types'
import FloatBoard from './FloatBoard.vue'
import { generateFloat, type FloatPuzzle } from './generator'
import { nextHint } from './hint'
import { EMPTY, initialState, isSolved, strokesOf, type FloatState } from './rules'

const filled = (cells: number[]) => cells.filter((digit) => digit !== EMPTY).length

export const float = defineGame<'float', FloatPuzzle, FloatState>({
  id: 'float',
  icon: HashtagIcon,
  accent: ['#ff6fa8', '#6fd6ff'],
  board: FloatBoard,
  generate: generateFloat,
  initialState,
  isSolved: (_, s) => isSolved(s),
  progress: (p, s) => (filled(s.cells) - filled(p.givens)) / (p.givens.length - filled(p.givens)),
  strokes: (_, s) => strokesOf(s),
  hint: nextHint,
})
