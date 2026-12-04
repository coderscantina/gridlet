import { describe, expect, it } from 'vitest'
import { generateDusk } from '@/games/dusk/generator'
import { generateFloat } from '@/games/float/generator'
import { generateFuse } from '@/games/fuse/generator'
import { generateGlide } from '@/games/glide/generator'
import { shortest } from '@/games/glide/rules'
import { generatePack } from '@/games/pack/generator'
import { generatePerch } from '@/games/perch/generator'
import { generatePlots } from '@/games/plots/generator'
import { generateTrail } from '@/games/trail/generator'
import { generateWeave } from '@/games/weave/generator'
import { dailyDifficulty, dailySeed } from './daily'
import { verifyDaily } from './verify'

const day = '2026-12-04'
const level = dailyDifficulty(day)
const trail = generateTrail(dailySeed('trail', day), level, day).solution
const plots = generatePlots(dailySeed('plots', day), level, day).solution
const weaveOn = (date: string) =>
  generateWeave(dailySeed('weave', date), dailyDifficulty(date), date).words.map(({ cells }, word) => ({ word, cells }))
const weave = weaveOn(day)
const fuse = generateFuse(dailySeed('fuse', day), level, day).solution
const glideBoard = generateGlide(dailySeed('glide', day), level, day)
const glide = shortest(glideBoard, glideBoard.start, new Set())!
const perch = generatePerch(dailySeed('perch', day), level, day).solution
const pack = generatePack(dailySeed('pack', day), level, day).solution
const dusk = generateDusk(dailySeed('dusk', day), level).solution
const float = generateFloat(dailySeed('float', day), level).solution

describe('verifyDaily', () => {
  it('accepts a real solution of every game', () => {
    expect(verifyDaily('trail', day, { path: trail })).toBe(true)
    expect(verifyDaily('plots', day, { rects: plots })).toBe(true)
    expect(verifyDaily('weave', day, { found: weave })).toBe(true)
    expect(verifyDaily('fuse', day, { moves: fuse })).toBe(true)
    expect(verifyDaily('glide', day, { moves: glide })).toBe(true)
    expect(verifyDaily('perch', day, { birds: perch, marks: [] })).toBe(true)
    expect(verifyDaily('pack', day, { at: pack })).toBe(true)
    expect(verifyDaily('dusk', day, { cells: dusk })).toBe(true)
    expect(verifyDaily('float', day, { cells: float })).toBe(true)
  })

  it('checks Weave against the puzzles of its day, before and after they changed', () => {
    for (const date of ['2026-12-06', '2026-12-07']) expect(verifyDaily('weave', date, { found: weaveOn(date) })).toBe(true)
  })

  it("rejects another day's solution", () => {
    expect(verifyDaily('trail', '2026-12-05', { path: trail })).toBe(false)
    expect(verifyDaily('plots', '2026-12-05', { rects: plots })).toBe(false)
    expect(verifyDaily('weave', '2026-12-05', { found: weave })).toBe(false)
    expect(verifyDaily('fuse', '2026-12-05', { moves: fuse })).toBe(false)
    expect(verifyDaily('glide', '2026-12-05', { moves: glide })).toBe(false)
    expect(verifyDaily('perch', '2026-12-05', { birds: perch })).toBe(false)
    expect(verifyDaily('pack', '2026-12-05', { at: pack })).toBe(false)
    expect(verifyDaily('dusk', '2026-12-05', { cells: dusk })).toBe(false)
    expect(verifyDaily('float', '2026-12-05', { cells: float })).toBe(false)
  })

  it('rejects boards that only look finished', () => {
    const jumpy = [trail[0], ...trail.slice(1, -1).sort((a, b) => a - b), trail.at(-1)]
    expect(verifyDaily('trail', day, { path: jumpy })).toBe(false)
    expect(verifyDaily('plots', day, { rects: plots.map(() => plots[0]) })).toBe(false)
    expect(verifyDaily('weave', day, { found: weave.map((f) => ({ ...f, cells: [] })) })).toBe(false)
    expect(verifyDaily('weave', day, { found: weave.map(() => weave[0]) })).toBe(false)
    expect(verifyDaily('fuse', day, { moves: [...fuse].reverse() })).toBe(false)
    expect(verifyDaily('glide', day, { moves: [...Array(glideBoard.limit).fill(glide[0]), ...glide] })).toBe(false)
    expect(verifyDaily('perch', day, { birds: perch.map(() => perch[0]) })).toBe(false)
    expect(verifyDaily('perch', day, { birds: perch.map((_, i) => i) })).toBe(false)
    expect(verifyDaily('pack', day, { at: pack.map(() => 0) })).toBe(false)
    expect(verifyDaily('dusk', day, { cells: dusk.map((kind) => 1 - kind) })).toBe(false)
    expect(verifyDaily('dusk', day, { cells: dusk.map(() => 2) })).toBe(false)
    expect(verifyDaily('float', day, { cells: float.map((digit) => 7 - digit) })).toBe(false)
  })

  it.each([null, 'solved', {}, { path: [null], rects: [null], found: [null], moves: [null], birds: [null], at: [null], cells: [null] }])(
    'survives junk: %j',
    (junk) => {
      for (const game of ['trail', 'plots', 'weave', 'fuse', 'glide', 'perch', 'pack', 'dusk', 'float'] as const)
        expect(verifyDaily(game, day, junk)).toBe(false)
    },
  )
})
