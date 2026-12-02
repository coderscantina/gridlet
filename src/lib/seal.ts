import { hashString, mulberry32, pick, shuffle } from './random'

export const SEAL_SIZE = 5

export interface Seal {
  /** Cells as `[row, column]`, in the order they fill. The second one mirrors the first. */
  pairs: { tone: 0 | 1; cells: [row: number, col: number][] }[]
  colors: readonly [string, string]
}

/** Every day has a picture of its own, a small mirrored pattern. Solving the day's puzzles fills it from the middle. */
export function sealOf(day: string, palette: readonly (readonly [string, string])[]): Seal {
  const rng = mulberry32(hashString(`seal:${day}`))
  const colors = pick(rng, palette)
  const half = Array.from({ length: SEAL_SIZE * 3 }, (_, i) => [Math.floor(i / 3), i % 3] as const)
  // 9 to 11 of 15 places are used: fewer fall apart, more are just a square.
  const used = shuffle(rng, half).slice(0, 9 + Math.floor(rng() * 3))
  const fromMiddle = ([row, col]: readonly [number, number]) => Math.hypot(row - 2, col - 2)
  const pairs = used
    .sort((a, b) => fromMiddle(a) - fromMiddle(b))
    .map(([row, col]) => ({
      tone: rng() < 0.6 ? (0 as const) : (1 as const),
      cells: (col === 2
        ? [[row, 2]]
        : [
            [row, col],
            [row, SEAL_SIZE - 1 - col],
          ]) as [number, number][],
    }))
  return { pairs, colors }
}
