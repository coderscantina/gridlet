import { createGlobalState, useStorage } from '@vueuse/core'
import type { Difficulty } from './types'

export interface Settings {
  sound: boolean
  /** Quiet music while solving. Only plays with `sound`. */
  music: boolean
  haptics: boolean
  locale: string
  trainDifficulty: Difficulty
  /** Games whose rules the player has already seen. */
  seenRules: string[]
}

export const useSettings = createGlobalState(() =>
  useStorage<Settings>(
    'gridlet:settings',
    {
      sound: true,
      music: false,
      haptics: true,
      locale: navigator.language.startsWith('de') ? 'de' : 'en',
      trainDifficulty: 'medium',
      seenRules: [],
    },
    localStorage,
    { mergeDefaults: true },
  ),
)
