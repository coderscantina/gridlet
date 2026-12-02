import type { Rng } from './random'

export interface GridSize {
  rows: number
  cols: number
}

export const rowOf = (cell: number, cols: number) => Math.floor(cell / cols)
export const colOf = (cell: number, cols: number) => cell % cols

export function neighbors({ rows, cols }: GridSize, cell: number): number[] {
  const r = rowOf(cell, cols)
  const c = colOf(cell, cols)
  const out: number[] = []
  if (r > 0) out.push(cell - cols)
  if (r < rows - 1) out.push(cell + cols)
  if (c > 0) out.push(cell - 1)
  if (c < cols - 1) out.push(cell + 1)
  return out
}

export const directions = ['up', 'down', 'left', 'right'] as const
export type Direction = (typeof directions)[number]

/** Rows and columns one step in each direction covers. */
export const step: Record<Direction, readonly [dr: number, dc: number]> = { up: [-1, 0], down: [1, 0], left: [0, -1], right: [0, 1] }

/** The cell next to `cell` in a direction on a square grid, or null at the edge. */
export function neighbor(size: number, cell: number, dir: Direction): number | null {
  const [dr, dc] = step[dir]
  const r = rowOf(cell, size) + dr
  const c = colOf(cell, size) + dc
  return r >= 0 && r < size && c >= 0 && c < size ? r * size + c : null
}

export const arrowKeys: Partial<Record<string, Direction>> = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' }

export function isAdjacent(cols: number, a: number, b: number): boolean {
  const dr = Math.abs(rowOf(a, cols) - rowOf(b, cols))
  const dc = Math.abs(colOf(a, cols) - colOf(b, cols))
  return dr + dc === 1
}

/**
 * Random Hamiltonian path through every cell, using the backbite algorithm.
 * Starts from a serpentine and applies random backbite moves until it is well mixed.
 */
export function hamiltonianPath(size: GridSize, rng: Rng): number[] {
  const { rows, cols } = size
  const path: number[] = []
  for (let r = 0; r < rows; r++) {
    for (let i = 0; i < cols; i++) path.push(r * cols + (r % 2 ? cols - 1 - i : i))
  }
  return backbite(size, path, rng)
}

/** Mixes a path with random backbite moves. It keeps visiting exactly the cells it started with. */
export function backbite(size: GridSize, start: number[], rng: Rng): number[] {
  let path = [...start]
  const inPath = new Set(start)
  const steps = path.length ** 2 * 2 + 200
  for (let s = 0; s < steps; s++) {
    if (rng() < 0.5) path.reverse()
    const end = path[0]!
    const options = neighbors(size, end).filter((nb) => inPath.has(nb) && nb !== path[1])
    const nb = options[Math.floor(rng() * options.length)]
    if (nb === undefined) continue
    const i = path.indexOf(nb)
    path = [...path.slice(0, i).reverse(), ...path.slice(i)]
  }
  return rng() < 0.5 ? path.reverse() : path
}
