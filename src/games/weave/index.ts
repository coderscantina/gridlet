import { LinkIcon } from '@heroicons/vue/20/solid'
import { defineGame } from '@/core/types'
import WeaveBoard from './WeaveBoard.vue'
import { generateWeave, type WeavePuzzle } from './generator'
import { lettersFound, nextHint, type WeaveState } from './rules'

export const weave = defineGame<'weave', WeavePuzzle, WeaveState>({
  id: 'weave',
  icon: LinkIcon,
  accent: ['#fbbf24', '#fb7185'],
  board: WeaveBoard,
  generate: generateWeave,
  initialState: () => ({ found: [], hinted: [] }),
  isSolved: (p, s) => s.found.length === p.words.length,
  progress: (p, s) => lettersFound(s) / p.letters.filter(Boolean).length,
  strokes: (_, s) => s.found.map((f) => f.cells),
  hint: nextHint,
})
