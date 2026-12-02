import { Squares2X2Icon } from '@heroicons/vue/20/solid'
import { defineGame } from '@/core/types'
import PlotsBoard from './PlotsBoard.vue'
import { generatePlots, rectCells, type PlotsPuzzle } from './generator'
import { coveredValid, nextHint, type PlotsState } from './rules'

export const plots = defineGame<'plots', PlotsPuzzle, PlotsState>({
  id: 'plots',
  icon: Squares2X2Icon,
  accent: ['#c084fc', '#f472b6'],
  board: PlotsBoard,
  generate: generatePlots,
  initialState: () => ({ rects: [] }),
  isSolved: (p, s) => coveredValid(p, s) === p.size ** 2,
  progress: (p, s) => coveredValid(p, s) / p.size ** 2,
  strokes: (p, s) => s.rects.map((rect) => rectCells(rect, p.size)),
  hint: nextHint,
})
