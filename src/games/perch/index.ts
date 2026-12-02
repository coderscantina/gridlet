import BirdMark from '@/components/BirdMark.vue'
import { defineGame } from '@/core/types'
import PerchBoard from './PerchBoard.vue'
import { generatePerch, type PerchPuzzle } from './generator'
import { nextHint, type PerchState } from './rules'

export const perch = defineGame<'perch', PerchPuzzle, PerchState>({
  id: 'perch',
  icon: BirdMark,
  accent: ['#4ade80', '#22d3ee'],
  board: PerchBoard,
  generate: generatePerch,
  initialState: () => ({ birds: [], marks: [] }),
  // The board never lets two birds clash, so a full one is solved.
  isSolved: (p, s) => s.birds.length === p.size,
  progress: (p, s) => s.birds.length / p.size,
  // By area, not by cell: a second try in the same area costs ink wherever the bird lands, so guessing doesn't pay.
  strokes: (p, s) => s.birds.map((bird) => [p.areas[bird]!]),
  hint: nextHint,
})
