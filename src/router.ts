import { useEventListener, useIntervalFn } from '@vueuse/core'
import { createRouter, createWebHistory } from 'vue-router'
import { usePlayer } from './core/player'
import { useProgress } from './core/progress'
import { findGame } from './core/registry'
import { useSettings } from './core/settings'
import { difficulties, type Difficulty } from './core/types'
import { dayKey } from './lib/dates'
import { randomSeed } from './lib/random'
import HomePage from './pages/HomePage.vue'

export const isDifficulty = (value: unknown): value is Difficulty => difficulties.includes(value as Difficulty)

export const router = createRouter({
  history: createWebHistory(),
  scrollBehavior: () => ({ top: 0 }),
  routes: [
    { path: '/', name: 'home', component: HomePage },
    {
      path: '/play/:gameId/:mode(daily|train)',
      name: 'play',
      component: () => import('./pages/PlayPage.vue'),
      props: true,
      beforeEnter(to) {
        if (!findGame(String(to.params.gameId))) return { name: 'home' }
        if (to.params.mode !== 'train') return true
        const seed = Number(to.query.seed)
        const level = to.query.level
        if (Number.isSafeInteger(seed) && seed >= 0 && isDifficulty(level)) return true
        return {
          ...to,
          query: {
            seed: Number.isSafeInteger(seed) && seed >= 0 ? seed : randomSeed(),
            level: isDifficulty(level) ? level : useSettings().value.trainDifficulty,
          },
        }
      },
    },
    { path: '/:pathMatch(.*)*', redirect: { name: 'home' } },
  ],
})

/** Dailies need an account, practice doesn't. The dialog continues to the daily after signing in. */
router.beforeEach((to, from) => {
  const { player, openDialog } = usePlayer()
  if (to.params.mode !== 'daily' || player.value) return true
  openDialog(to.fullPath)
  return from.matched.length ? false : { name: 'home' }
})

/**
 * A new day starts with a fresh page, which also brings the latest release. Home does that by itself, any
 * other page when it is left, so a daily that is still being solved at midnight can be finished.
 */
export function startNewDays() {
  const { today } = useProgress()
  const check = () => {
    if (router.currentRoute.value.name !== 'play' && dayKey() !== today) location.reload()
  }
  router.afterEach((_to, _from, failure) => {
    if (!failure && dayKey() !== today) location.reload()
  })
  useIntervalFn(check, 1000)
  useEventListener(document, 'visibilitychange', check)
}
