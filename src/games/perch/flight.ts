/** Where a flying bird is, in cells from its perch. `turn` is in radians. */
export interface Pose {
  x: number
  y: number
  turn: number
  opacity: number
}

export type Heading = 'left' | 'right'

const STEPS = 14
const sides = { left: -1, right: 1 } as const
const along = (pose: (t: number) => Pose) => Array.from({ length: STEPS + 1 }, (_, i) => pose(i / STEPS))

/** From the nearer side of the board, in a curve that ends steeply, and with the feet first. */
export function flyIn(col: number, size: number): { poses: Pose[]; heading: Heading } {
  const heading = col < size / 2 ? 'right' : 'left'
  const way = sides[heading]
  const from = (heading === 'right' ? col : size - 1 - col) + 1
  return {
    heading,
    poses: along((t) => ({
      x: -way * from * (1 - t) ** 1.7,
      y: -1.5 * (1 - t ** 2.2) - 0.12 * Math.sin(t * Math.PI * 4) * (1 - t),
      turn: way * (0.3 * (1 - t) - 0.5 * Math.sin(t ** 2 * Math.PI)),
      opacity: Math.min(1, t * 5),
    })),
  }
}

/** Up and away, to the nearer side unless told otherwise. */
export function flyOff(
  col: number,
  size: number,
  heading: Heading = col < size / 2 ? 'left' : 'right',
): { poses: Pose[]; heading: Heading } {
  const way = sides[heading]
  const to = (heading === 'left' ? col : size - 1 - col) + 1
  return {
    heading,
    poses: along((t) => ({
      x: way * to * t ** 1.8,
      y: -2.4 * (1 - (1 - t) ** 1.6),
      turn: way * -0.45 * Math.sin(Math.min(1, t * 1.4) * Math.PI),
      opacity: Math.min(1, (1 - t) * 4),
    })),
  }
}

const smooth = (t: number) => t * t * (3 - 2 * t)

/**
 * One lap around a board of `size` cells, for birds that sit at `perches`. They line up evenly on a circle,
 * in the order they sit around the middle, so nobody crosses anybody's way. Starts and ends on the perches.
 */
export function circle(perches: readonly { x: number; y: number }[], size: number): (t: number) => (Pose & { heading: Heading })[] {
  const middle = size / 2
  const seats = perches.map(({ x, y }) => ({ angle: Math.atan2(y - middle, x - middle), radius: Math.hypot(x - middle, y - middle) }))
  const order = seats.map((_, i) => i).sort((a, b) => seats[a]!.angle - seats[b]!.angle)
  const start = seats[order[0]!]?.angle ?? 0
  return (t) => {
    const out = smooth(Math.min(1, t / 0.25, (1 - t) / 0.25))
    return seats.map(({ angle, radius }, i) => {
      const slot = start + (order.indexOf(i) / seats.length) * Math.PI * 2
      const at = angle + (slot - angle) * out + smooth(t) * Math.PI * 2
      const far = radius + (size * 0.42 - radius) * out
      const right = -Math.sin(at) > 0
      return {
        x: middle + Math.cos(at) * far - perches[i]!.x,
        y: middle + Math.sin(at) * far - perches[i]!.y - Math.sin(t * Math.PI * 8 + i) * 0.1 * out,
        // It leans into the climb and the dive.
        turn: Math.cos(at) * 0.35 * out * (right ? 1 : -1),
        opacity: 1,
        heading: right ? 'right' : 'left',
      }
    })
  }
}
