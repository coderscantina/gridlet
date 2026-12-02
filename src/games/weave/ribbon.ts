import { closed, type Point } from '@/lib/curve'

/** Distance between two points along the ribbon, in cells. */
const STEP = 0.1
/** How far before a corner the ribbon starts to turn. */
const TURN = 0.2
/** Half its width between two letters, and how much wider it is around one. */
const THIN = 0.275
const BEAD = 0.085

/** Where a line is after `s`, and the last point after its end. */
function along(line: readonly Point[], s: number): Point {
  let left = Math.max(0, s)
  for (let i = 1; i < line.length; i++) {
    const [a, b] = [line[i - 1]!, line[i]!]
    const span = Math.hypot(b.x - a.x, b.y - a.y)
    if (left <= span && span) return { x: a.x + ((b.x - a.x) * left) / span, y: a.y + ((b.y - a.y) * left) / span }
    left -= span
  }
  return line.at(-1)!
}

export const lengthOf = (line: readonly Point[]) =>
  line.slice(1).reduce((sum, p, i) => sum + Math.hypot(p.x - line[i]!.x, p.y - line[i]!.y), 0)

/** Like `along`, with the corners cut. */
function rounded(line: readonly Point[], length: number, s: number): Point {
  const turn = Math.min(TURN, s, length - s)
  if (turn <= 0.001) return along(line, s)
  const parts = [-1, -0.5, 0, 0.5, 1].map((t) => along(line, s + t * turn))
  return { x: parts.reduce((sum, p) => sum + p.x, 0) / 5, y: parts.reduce((sum, p) => sum + p.y, 0) / 5 }
}

/**
 * Outline of a soft ribbon along the first `reach` cells of `line`. `beads` holds how full it is around each letter,
 * 1 at rest. `shiver` is how far it swings sideways, at `time` in seconds.
 */
export function ribbonPath(line: readonly Point[], reach: number, beads: readonly number[], shiver = 0, time = 0): string {
  const length = lengthOf(line)
  const end = Math.max(0.02, Math.min(reach, length))
  const count = Math.max(2, Math.ceil(end / STEP) + 1)
  const middle = Array.from({ length: count }, (_, i) => rounded(line, length, (i / (count - 1)) * end))
  // A line of one letter has no length, but still a direction.
  if (length < 0.02) middle[1] = { x: middle[0]!.x + 0.02, y: middle[0]!.y }
  const wide = (s: number) => {
    const bead = Math.round(s)
    const full = Math.cos(Math.PI * (s - bead)) ** 2
    return Math.max(0.04, THIN + BEAD * (beads[bead] ?? 0) * full)
  }
  const sides = middle.map((p, i) => {
    const [a, b] = [middle[Math.max(0, i - 1)]!, middle[Math.min(count - 1, i + 1)]!]
    const heading = Math.atan2(b.y - a.y, b.x - a.x)
    const s = (i / (count - 1)) * end
    const swing = shiver * Math.sin(s * 4.5 - time * 55)
    return { x: p.x - Math.sin(heading) * swing, y: p.y + Math.cos(heading) * swing, heading, wide: wide(s) }
  })
  const off = ({ x, y, heading, wide }: (typeof sides)[number], angle: number, size = wide) => ({
    x: x + Math.cos(heading + angle) * size,
    y: y + Math.sin(heading + angle) * size,
  })
  const quarter = Math.PI / 2
  /** One edge. Inside a turn it would cross itself, so points that are covered by the ribbon around them are left out. */
  const edge = (angle: number) =>
    sides.flatMap((side, i) => {
      const point = off(side, angle)
      const near = sides.slice(Math.max(0, i - 7), i + 8)
      return near.some((other) => Math.hypot(point.x - other.x, point.y - other.y) < other.wide - 0.012) ? [] : [point]
    })
  const round = [-0.66, -0.33, 0, 0.33, 0.66].map((t) => t * quarter)
  const [first, last] = [sides[0]!, sides.at(-1)!]
  return closed([
    ...edge(-quarter),
    ...round.map((angle) => off(last, angle, last.wide * 1.03)),
    ...edge(quarter).reverse(),
    ...round.map((angle) => off(first, Math.PI + angle, first.wide * 1.03)),
  ])
}
