import type { Spring } from '@/lib/motion'

export const sides = ['top', 'right', 'bottom', 'left'] as const
export type Side = (typeof sides)[number]
export type Bulge = Partial<Record<Side, number>>

/** The moving shape of a plot: where its edges are, and how far the middle of each is bent out. */
export interface Jelly {
  edges: Record<Side, Spring>
  bends: Record<Side, Spring>
}

const RADIUS = 0.2
const n = (v: number) => Math.round(v * 1000) / 1000

/** A rounded rectangle whose straight edges are curves through their bent middle. */
export function jellyPath({ edges, bends }: Jelly): string {
  const [t, r, b, l] = sides.map((side) => edges[side].value) as [number, number, number, number]
  // The control point of a curve is twice as far out as its middle.
  const [bt, br, bb, bl] = sides.map((side) => bends[side].value * 2) as [number, number, number, number]
  const q = Math.max(0, Math.min(RADIUS, (r - l) / 2, (b - t) / 2))
  const [x, y] = [(l + r) / 2, (t + b) / 2]
  return [
    `M${n(l + q)} ${n(t)}Q${n(x)} ${n(t - bt)} ${n(r - q)} ${n(t)}Q${n(r)} ${n(t)} ${n(r)} ${n(t + q)}`,
    `Q${n(r + br)} ${n(y)} ${n(r)} ${n(b - q)}Q${n(r)} ${n(b)} ${n(r - q)} ${n(b)}`,
    `Q${n(x)} ${n(b + bb)} ${n(l + q)} ${n(b)}Q${n(l)} ${n(b)} ${n(l)} ${n(b - q)}`,
    `Q${n(l - bl)} ${n(y)} ${n(l)} ${n(t + q)}Q${n(l)} ${n(t)} ${n(l + q)} ${n(t)}Z`,
  ].join('')
}

const lying = (value: number): Spring => ({ value, velocity: 0 })

/** A blob the size of a clue, for plots that ooze out of it instead of being drawn. */
export const droplet = ({ x, y }: { x: number; y: number }): Jelly => ({
  edges: { top: lying(y - 0.3), right: lying(x + 0.3), bottom: lying(y + 0.3), left: lying(x - 0.3) },
  bends: { top: lying(0.02), right: lying(0.02), bottom: lying(0.02), left: lying(0.02) },
})
