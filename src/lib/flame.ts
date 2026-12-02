import { closed, type Point } from './curve'

/** One sheet of the flame. The sheets lie on top of each other, hotter and smaller towards the middle. */
export interface Sheet {
  color: string
  /** Half its width at the head, in cells. */
  radius: number
  /** Share of the flame's length. */
  reach: number
}

export const sheets: Sheet[] = [
  { color: '#e0412a', radius: 0.47, reach: 1 },
  { color: '#ff7a24', radius: 0.385, reach: 0.82 },
  { color: '#ffbe3d', radius: 0.29, reach: 0.6 },
  { color: '#fff0b8', radius: 0.19, reach: 0.36 },
]

/** Distance between two points along the flame, in cells. */
const STEP = 0.09
/** How far corners are cut, in steps to both sides. */
const ROUNDING = 3

/** Points every `STEP` from the end of `line` backwards, with rounded corners. At least two. */
export function walkBack(line: readonly Point[], length: number): Point[] {
  const points: Point[] = []
  let left = length
  let ahead = 0
  for (let i = line.length - 1; i > 0 && left > 0; i--) {
    const [a, b] = [line[i]!, line[i - 1]!]
    const span = Math.hypot(b.x - a.x, b.y - a.y)
    for (; ahead < Math.min(span, left); ahead += STEP)
      points.push({ x: a.x + ((b.x - a.x) * ahead) / span, y: a.y + ((b.y - a.y) * ahead) / span })
    ahead -= span
    left -= span
  }
  const head = line.at(-1)!
  if (points.length < 2) return [head, { x: head.x, y: head.y - STEP }]
  return points.map((point, i) => {
    const reach = Math.min(ROUNDING, i, points.length - 1 - i)
    if (!reach) return point
    const near = points.slice(i - reach, i + reach + 1)
    return { x: near.reduce((sum, p) => sum + p.x, 0) / near.length, y: near.reduce((sum, p) => sum + p.y, 0) / near.length }
  })
}

/**
 * The middle of the flame, from its head to its tip: along the line it burns on, then up, the way a flame
 * stands when nothing moves. `time` is in seconds. `lean` is how far it turns to the side before it goes up, in radians.
 */
export function spine(line: readonly Point[], length: number, tongue: number, time: number, lean = 0): Point[] {
  const points = walkBack(line, length)
  const [before, end] = [points.at(-2)!, points.at(-1)!]
  let heading = Math.atan2(end.y - before.y, end.x - before.x)
  let { x, y } = end
  const steps = Math.ceil(tongue / STEP)
  for (let i = 1; i <= steps; i++) {
    const sway = -Math.PI / 2 + lean * (1 - i / steps) + Math.sin(time * 9 - i * 0.35) * 0.55
    const turn = Math.atan2(Math.sin(sway - heading), Math.cos(sway - heading))
    heading += turn * 0.28
    x += Math.cos(heading) * STEP
    y += Math.sin(heading) * STEP
    points.push({ x, y })
  }
  return points
}

/** Outline of one sheet: round at the head, licking along its sides, and pointed at the tip. `wild` is how far the sides lick. */
export function sheetPath(middle: readonly Point[], { radius, reach }: Sheet, size: number, time: number, wild = 0.55): string {
  const count = Math.max(3, Math.round(middle.length * reach))
  const left: Point[] = []
  const right: Point[] = []
  for (let i = 0; i < count; i++) {
    const here = middle[Math.min(i, middle.length - 1)]!
    const next = middle[Math.min(i + 1, middle.length - 1)]!
    const last = middle[Math.max(0, Math.min(i, middle.length - 1) - 1)]!
    const heading = Math.atan2(next.y - last.y, next.x - last.x)
    const u = i / (count - 1)
    const taper = (1 - u) ** 0.9 * Math.min(1, 0.82 + u * 1.6)
    for (const side of [-1, 1]) {
      const normal = { x: -Math.sin(heading) * side, y: Math.cos(heading) * side }
      // Tongues travel towards the tip, and stand higher on the side that faces up.
      const lick = Math.sin(i * 0.62 - time * 17 + side * 1.7) * 0.6 + Math.sin(i * 0.31 - time * 11 - side + radius * 9) * 0.4
      const wide = radius * size * taper * (1 + lick * wild * Math.min(1, u * 2.2) + Math.max(0, -normal.y) * 0.3 * u)
      const point = { x: here.x + normal.x * wide, y: here.y + normal.y * wide }
      if (side < 0) left.push(point)
      else right.push(point)
    }
  }
  const [head, behind] = [middle[0]!, middle[1]!]
  const front = Math.atan2(head.y - behind.y, head.x - behind.x)
  const cap = [-1, -0.5, 0, 0.5, 1].map((t) => {
    const angle = front + t * 1.1
    return { x: head.x + Math.cos(angle) * radius * size * 0.86, y: head.y + Math.sin(angle) * radius * size * 0.86 }
  })
  // Seen from the head, `left` is on the side the cap ends on.
  return closed([...cap, ...left, ...right.reverse()])
}

/** Tongues of a flame that burns on the spot, in its own units: it is about 1 wide and stands on 0, 0. */
const tongues = [
  { x: -0.2, y: -0.02, width: 0.62, height: 0.42, pace: 0.62, phase: 2.1 },
  { x: 0.21, y: -0.02, width: 0.58, height: 0.56, pace: 0.7, phase: 4.4 },
  { x: 0, y: 0, width: 0.92, height: 1.05, pace: 0.54, phase: 0 },
]

/** Only an angry flame has them. They shoot out to the sides and curl up. */
const horns = [
  { x: -0.24, y: -0.04, width: 0.56, height: 0.92, pace: 0.66, phase: 1.2, lean: -1.25 },
  { x: 0.24, y: -0.04, width: 0.56, height: 0.98, pace: 0.6, phase: 3.3, lean: 1.25 },
]

/**
 * A standing flame, one path per sheet. The tongues dance at their own pace and melt into one shape.
 * `rage` is 0 for a calm flame and 1 for an angry one.
 */
export function standing(size: number, time: number, rage = 0): string[] {
  const all = [
    ...tongues.map((tongue) => ({ ...tongue, lean: 0 })),
    ...(rage > 0.02 ? horns.map((horn) => ({ ...horn, width: horn.width * Math.min(1, rage * 2), height: horn.height * rage })) : []),
  ]
  const parts = all.map(({ x, y, width, height, pace, phase, lean }) => {
    const at = time * pace + phase
    const stretch = 1 + Math.sin(at * 5.3) * 0.1 + Math.sin(at * 8.9) * 0.06
    return { middle: spine([{ x, y }], 0, height * size * stretch, at, lean), width: width * size, at }
  })
  return sheets.map((sheet) => parts.map(({ middle, width, at }) => sheetPath(middle, sheet, width, at, 0.55 + rage * 0.35)).join(''))
}
