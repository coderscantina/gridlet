/*
 * Shows how hard the generated puzzles are, per game and difficulty.
 *
 *   bun run quality [--seeds=200] [game ...]
 *   TABLE=<table> bun run quality --real    also compares the ratings to how long players took (read-only)
 */
import { dailyDifficulty, dailySeed } from '@/core/daily'
import { misfit, type Quality } from '@/core/quality'
import type { GameId } from '@/core/registry'
import { difficulties, type Difficulty } from '@/core/types'
import { duskQuality, generateDusk } from '@/games/dusk/generator'
import { floatQuality, generateFloat } from '@/games/float/generator'
import { fuseQuality, generateFuse } from '@/games/fuse/generator'
import { generateGlide, glideQuality } from '@/games/glide/generator'
import { generatePack, packQuality } from '@/games/pack/generator'
import { generatePerch, perchQuality } from '@/games/perch/generator'
import { generatePlots, plotsQuality } from '@/games/plots/generator'
import { generateTrail, trailQuality } from '@/games/trail/generator'
import { generateWeave, weaveQuality } from '@/games/weave/generator'
import { addDays, dayKey, puzzleNumber } from '@/lib/dates'
import { hashString } from '@/lib/random'
import { quantile, realTimes } from './realTimes'

const game = <P>(generate: (seed: number, difficulty: Difficulty, day?: string) => P, { build, rate, bands }: Quality<P>) => ({
  bands,
  rateDaily: (id: GameId, day: string) => rate(generate(dailySeed(id, day), dailyDifficulty(day), day)),
  /** The rating before and after selection, and how long the puzzle took. */
  sample(seed: number, difficulty: Difficulty) {
    const start = performance.now()
    const puzzle = generate(seed, difficulty)
    const ms = performance.now() - start
    return { ms, first: rate(build(seed, difficulty)), picked: rate(puzzle) }
  },
})

const games = {
  trail: game(generateTrail, trailQuality),
  plots: game(generatePlots, plotsQuality),
  weave: game(generateWeave, weaveQuality),
  fuse: game(generateFuse, fuseQuality),
  glide: game(generateGlide, glideQuality),
  perch: game(generatePerch, perchQuality),
  pack: game(generatePack, packQuality),
  dusk: game(generateDusk, duskQuality),
  float: game(generateFloat, floatQuality),
} satisfies Record<GameId, unknown>

const args = process.argv.slice(2)
const seeds = Number(args.find((arg) => arg.startsWith('--seeds='))?.slice('--seeds='.length) ?? 200)
const ids = (Object.keys(games) as GameId[]).filter((id) => args.includes(id) || args.every((arg) => arg.startsWith('--')))

const spread = (values: number[], points: number[]) => points.map((p) => quantile(values, p).toFixed(1)).join(' / ')
const percent = (share: number) => `${Math.round(share * 100)}%`

/** `rejected` first candidates were outside the band. Of the puzzles that were picked in the end, `missed` still are. */
function report(id: GameId, difficulty: Difficulty) {
  const { sample, bands } = games[id]
  const band = bands[difficulty]
  // The first puzzles only warm up the engine.
  const samples = Array.from({ length: seeds + 5 }, (_, i) => sample(hashString(`quality:${i}`), difficulty)).slice(5)
  const outside = (ratings: number[]) => percent(ratings.filter((rating) => misfit(rating, band)).length / seeds)
  const first = samples.map((s) => s.first)
  const picked = samples.map((s) => s.picked)
  return {
    game: id,
    difficulty,
    band: band.join(' to '),
    'first p10/med/p90': spread(first, [0.1, 0.5, 0.9]),
    'picked p10/med/p90': spread(picked, [0.1, 0.5, 0.9]),
    rejected: outside(first),
    missed: outside(picked),
    'ms med/p95/max': spread(
      samples.map((s) => s.ms),
      [0.5, 0.95, 1],
    ),
  }
}

const table = args.includes('--real') ? process.env.TABLE : undefined
if (args.includes('--real') && !table) throw new Error('Set TABLE to the name of the DynamoDB table.')

console.table(ids.flatMap((id) => difficulties.map((difficulty) => report(id, difficulty))))

if (table) {
  const { DynamoDBClient } = await import('@aws-sdk/client-dynamodb')
  const { dynamoStore } = await import('../api/dynamoStore')
  const store = dynamoStore(new DynamoDBClient(), table)
  const today = dayKey()
  const past = Array.from({ length: puzzleNumber(today) - 1 }, (_, i) => addDays(today, -i - 1)).reverse()
  for (const id of ids) {
    const { days, correlation } = await realTimes(store, id, past, (day) => games[id].rateDaily(id, day))
    console.log(`\n${id}: ${days.length} days with enough players`)
    for (const { day, rating, ms } of days) console.log(`  ${day}  rating ${rating.toFixed(1)}  median ${Math.round(ms)} ms`)
    console.log(correlation === null ? '  Not enough results to compare.' : `  rank correlation ${correlation.toFixed(2)}`)
  }
}
