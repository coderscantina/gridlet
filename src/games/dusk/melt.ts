import type { Point } from '@/lib/curve'
import { colOf, rowOf } from '@/lib/grid'
import { SIZE } from './rules'

/** How equal neighbours melt into each other. Lengths in cells. */

/** Between a tile and the edge of its cell. */
export const GAP = 0.055

export const middleOf = (cell: number): Point => ({ x: colOf(cell, SIZE) + 0.5, y: rowOf(cell, SIZE) + 0.5 })

/** Every two cells that share an edge. */
export const joints = Array.from({ length: SIZE * SIZE }, (_, a) => [
  ...(colOf(a, SIZE) < SIZE - 1 ? [{ a, b: a + 1 }] : []),
  ...(rowOf(a, SIZE) < SIZE - 1 ? [{ a, b: a + SIZE }] : []),
]).flat()

/** Every point where four cells meet, with the joints around it as indices of `joints`. */
export const corners = Array.from({ length: (SIZE - 1) ** 2 }, (_, i) => {
  const cell = Math.floor(i / (SIZE - 1)) * SIZE + (i % (SIZE - 1))
  const [right, below] = [cell + 1, cell + SIZE]
  const around = [
    [cell, right],
    [cell, below],
    [right, below + 1],
    [below, below + 1],
  ]
  return {
    x: colOf(cell, SIZE) + 1,
    y: rowOf(cell, SIZE) + 1,
    joints: around.map(([a, b]) => joints.findIndex((joint) => joint.a === a && joint.b === b)),
  }
})

/** A neck starts this far inside a tile, so it stays in touch with one that wobbles. */
const DEEP = GAP + 0.16
/** Where it leaves the tile, just behind the edge. */
const ROOT = GAP + 0.04
const n = (v: number) => Math.round(v * 1000) / 1000

/** The goo between two tiles. At 1 they are one, towards 0 it gets thin in the middle and tears. */
export function neckPath({ a, b }: { a: number; b: number }, melted: number): string {
  const waist = melted * 0.31 - 0.03
  if (waist <= 0) return ''
  const root = waist + 0.08
  const from = middleOf(a)
  const flat = b === a + 1
  const at = (along: number, across: number) =>
    flat ? `${n(from.x + 0.5 + along)} ${n(from.y + across)}` : `${n(from.x + across)} ${n(from.y + 0.5 + along)}`
  return [
    `M${at(-DEEP, -waist)}L${at(-ROOT, -root)}C${at(-GAP * 0.7, -waist)} ${at(GAP * 0.7, -waist)} ${at(ROOT, -root)}L${at(DEEP, -waist)}`,
    `L${at(DEEP, waist)}L${at(ROOT, root)}C${at(GAP * 0.7, waist)} ${at(-GAP * 0.7, waist)} ${at(-ROOT, root)}L${at(-DEEP, waist)}Z`,
  ].join('')
}

/** Half the size of the patch that closes the hole between four tiles, once all their necks are nearly grown. */
export const patchAt = (melted: number) => Math.max(0, Math.min(1, (melted - 0.65) / 0.3)) * 0.27
