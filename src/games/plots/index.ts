import { LayoutGrid } from 'lucide-vue-next'
import { defineGame } from '@/core/types'
import PlotsBoard from './PlotsBoard.vue'
import { generatePlots, type PlotsPuzzle } from './generator'
import { coveredValid, nextHint, type PlotsState } from './rules'

export const plots = defineGame<'plots', PlotsPuzzle, PlotsState>({
  id: 'plots',
  icon: LayoutGrid,
  accent: ['#c084fc', '#f472b6'],
  board: PlotsBoard,
  generate: generatePlots,
  initialState: () => ({ rects: [] }),
  isSolved: (p, s) => coveredValid(p, s) === p.size ** 2,
  progress: (p, s) => coveredValid(p, s) / p.size ** 2,
  hint: nextHint,
})
