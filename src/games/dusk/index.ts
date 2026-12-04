import { MoonIcon } from '@heroicons/vue/20/solid'
import { defineGame } from '@/core/types'
import DuskBoard from './DuskBoard.vue'
import { generateDusk, type DuskPuzzle } from './generator'
import { nextHint } from './hint'
import { EMPTY, initialState, isSolved, strokesOf, type DuskState } from './rules'

const filled = (cells: number[]) => cells.filter((kind) => kind !== EMPTY).length

export const dusk = defineGame<'dusk', DuskPuzzle, DuskState>({
  id: 'dusk',
  icon: MoonIcon,
  accent: ['#a3a1ff', '#ffb65c'],
  board: DuskBoard,
  generate: generateDusk,
  initialState,
  isSolved,
  progress: (p, s) => (filled(s.cells) - filled(p.givens)) / (p.givens.length - filled(p.givens)),
  strokes: (_, s) => strokesOf(s),
  hint: nextHint,
})
