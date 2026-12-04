import { generateDusk } from '@/games/dusk/generator'
import { verifyDusk } from '@/games/dusk/verify'
import { generateFloat } from '@/games/float/generator'
import { verifyFloat } from '@/games/float/verify'
import { generateFuse } from '@/games/fuse/generator'
import { verifyFuse } from '@/games/fuse/verify'
import { generateGlide } from '@/games/glide/generator'
import { verifyGlide } from '@/games/glide/verify'
import { generatePack } from '@/games/pack/generator'
import { verifyPack } from '@/games/pack/verify'
import { generatePerch } from '@/games/perch/generator'
import { verifyPerch } from '@/games/perch/verify'
import { generatePlots } from '@/games/plots/generator'
import { verifyPlots } from '@/games/plots/verify'
import { generateTrail } from '@/games/trail/generator'
import { verifyTrail } from '@/games/trail/verify'
import { generateWeave } from '@/games/weave/generator'
import { verifyWeave } from '@/games/weave/verify'
import { dailyDifficulty, dailySeed } from './daily'
import type { GameId } from './registry'
import type { Difficulty } from './types'

/**
 * Pairs a generator with its check. The boards' own `isSolved` trusts moves the board already
 * vetted. These take whatever a client sends, so they check every rule. No Vue in here, the API imports it.
 */
const check =
  <P>(generate: (seed: number, difficulty: Difficulty, day: string) => P, verify: (puzzle: P, state: object) => boolean) =>
  (seed: number, difficulty: Difficulty, day: string, state: unknown) =>
    typeof state === 'object' && state !== null && verify(generate(seed, difficulty, day), state)

const checks = {
  trail: check(generateTrail, verifyTrail),
  plots: check(generatePlots, verifyPlots),
  weave: check(generateWeave, verifyWeave),
  fuse: check(generateFuse, verifyFuse),
  glide: check(generateGlide, verifyGlide),
  perch: check(generatePerch, verifyPerch),
  pack: check(generatePack, verifyPack),
  dusk: check(generateDusk, verifyDusk),
  float: check(generateFloat, verifyFloat),
} satisfies Record<GameId, unknown>

export const gameIds = Object.keys(checks) as GameId[]
export const isGameId = (id: string): id is GameId => Object.hasOwn(checks, id)

/** Whether `state` is a complete, legal solution of that day's puzzle. */
export const verifyDaily = (game: GameId, day: string, state: unknown) =>
  checks[game](dailySeed(game, day), dailyDifficulty(day), day, state)
