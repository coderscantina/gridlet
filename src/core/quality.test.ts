import { describe, expect, it } from 'vitest'
import { duskQuality, generateDusk } from '@/games/dusk/generator'
import { floatQuality, generateFloat } from '@/games/float/generator'
import { fuseQuality, generateFuse } from '@/games/fuse/generator'
import { generateGlide, glideQuality } from '@/games/glide/generator'
import { generatePack, packQuality } from '@/games/pack/generator'
import { generatePerch, perchQuality } from '@/games/perch/generator'
import { generatePlots, plotsQuality } from '@/games/plots/generator'
import { generateTrail, trailQuality } from '@/games/trail/generator'
import { generateWeave, weaveQuality } from '@/games/weave/generator'
import { addDays, daysBetween } from '@/lib/dates'
import { hashString } from '@/lib/random'
import { dailyDifficulty, dailySeed } from './daily'
import { pickRated, RATED_FROM, type Quality } from './quality'
import type { GameId } from './registry'
import { difficulties, type Difficulty } from './types'

const LAUNCH = '2026-12-01'
const knownDays = Array.from({ length: daysBetween(LAUNCH, RATED_FROM) }, (_, i) => addDays(LAUNCH, i))

const game = <P>(
  id: GameId,
  /** Hash of all its dailies from before `RATED_FROM`, taken with the code that first made them. */
  known: number,
  generate: (seed: number, difficulty: Difficulty, day?: string) => P,
  { rate }: Quality<P>,
) => ({
  id,
  known,
  daily: (day: string) => JSON.stringify(generate(dailySeed(id, day), dailyDifficulty(day), day)),
  ratings: (difficulty: Difficulty, count: number) =>
    Array.from({ length: count }, (_, seed) => rate(generate(seed, difficulty))).sort((a, b) => a - b),
})

const games = [
  game('trail', 2117394672, generateTrail, trailQuality),
  game('plots', 2575042419, generatePlots, plotsQuality),
  game('weave', 1234710491, generateWeave, weaveQuality),
  game('fuse', 1911578011, generateFuse, fuseQuality),
  game('glide', 224112631, generateGlide, glideQuality),
  game('perch', 8802928, generatePerch, perchQuality),
  game('pack', 1540644870, generatePack, packQuality),
  game('dusk', 3018517018, generateDusk, duskQuality),
  game('float', 2315948964, generateFloat, floatQuality),
]

describe('rated puzzles', () => {
  it.each(games)('leave the $id dailies from before the change as they were', ({ known, daily }) => {
    expect(hashString(knownDays.map(daily).join())).toBe(known)
  })

  it.each(games)('get clearly harder with the difficulty in $id', ({ ratings }) => {
    const [easy, medium, hard] = difficulties.map((difficulty) => ratings(difficulty, 20))
    // All but the odd one out of each level are below all but the odd one out of the next.
    expect(easy![17]).toBeLessThan(medium![2]!)
    expect(medium![17]).toBeLessThan(hard![2]!)
  })
})

describe('pickRated', () => {
  const quality = (ratings: number[], tries = ratings.length) => {
    let next = 0
    const bands = { easy: [10, 20], medium: [20, 30], hard: [30, 40] } as const
    return { build: () => ratings[next++]!, rate: (rating: number) => rating, bands, tries }
  }

  it('takes the first puzzle that suits the difficulty', () => {
    expect(pickRated(quality([5, Infinity, 12, 15]), 1, 'easy')).toBe(12)
  })

  it('settles for the closest when none does', () => {
    expect(pickRated(quality([Infinity, 3, 23, 8, 15], 4), 1, 'easy')).toBe(8)
  })
})
