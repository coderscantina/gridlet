import { MapIcon } from '@heroicons/vue/20/solid'
import { defineGame } from '@/core/types'
import TrailBoard from './TrailBoard.vue'
import { generateTrail, type TrailPuzzle } from './generator'

export interface TrailState {
  path: number[]
}

export const trail = defineGame<'trail', TrailPuzzle, TrailState>({
  id: 'trail',
  icon: MapIcon,
  accent: ['#2dd4bf', '#a3e635'],
  board: TrailBoard,
  generate: generateTrail,
  initialState: () => ({ path: [] }),
  isSolved: (p, s) => s.path.length === p.size ** 2 && s.path.at(-1) === p.solution.at(-1),
  progress: (p, s) => s.path.length / p.size ** 2,
  strokes: (_, s) => s.path.map((cell) => [cell]),
  hint(p, s) {
    const correct = s.path.findIndex((cell, i) => cell !== p.solution[i])
    const kept = correct === -1 ? s.path.length : correct
    if (kept >= p.solution.length) return null
    return { path: p.solution.slice(0, Math.min(p.solution.length, Math.max(kept, 1) + 3)) }
  },
})
