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

/** Outline of one sheet: round at the head, licking along its sides, and pointed at the tip. `rage` makes it lean and jagged. */
export function sheetPath(middle: readonly Point[], { radius, reach }: Omit<Sheet, 'color'>, size: number, time: number, rage = 0): string {
  const count = Math.max(3, Math.round(middle.length * reach))
  const left: Point[] = []
  const right: Point[] = []
  for (let i = 0; i < count; i++) {
    const here = middle[Math.min(i, middle.length - 1)]!
    const next = middle[Math.min(i + 1, middle.length - 1)]!
    const last = middle[Math.max(0, Math.min(i, middle.length - 1) - 1)]!
    const heading = Math.atan2(next.y - last.y, next.x - last.x)
    const u = i / (count - 1)
    const taper = (1 - u) ** (0.9 + rage * 0.45) * Math.min(1, 0.82 + u * 1.6)
    for (const side of [-1, 1]) {
      const normal = { x: -Math.sin(heading) * side, y: Math.cos(heading) * side }
      // Tongues travel towards the tip, and stand higher on the side that faces up.
      const lick = Math.sin(i * 0.62 - time * 17 + side * 1.7) * 0.6 + Math.sin(i * 0.31 - time * 11 - side + radius * 9) * 0.4
      const wide = radius * size * taper * (1 + lick * (0.55 + rage * 0.3) * Math.min(1, u * 2.2) + Math.max(0, -normal.y) * 0.3 * u)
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

/** Only an angry flame has them: thin ones that shoot out to the sides and curl up, and spikes in between. */
const spikes = [
  { x: -0.2, y: 0, width: 0.4, height: 1.02, pace: 0.8, phase: 1.2, lean: -1.45 },
  { x: 0.2, y: 0, width: 0.4, height: 1.08, pace: 0.74, phase: 3.3, lean: 1.45 },
  { x: -0.12, y: -0.04, width: 0.46, height: 0.98, pace: 0.9, phase: 5.1, lean: -0.6 },
  { x: 0.13, y: -0.04, width: 0.44, height: 0.9, pace: 0.96, phase: 0.6, lean: 0.62 },
]

/** In anger the sheets are narrower and reach further, around a long white core. */
const lean: Omit<Sheet, 'color'>[] = [
  { radius: 0.47, reach: 1 },
  { radius: 0.35, reach: 0.88 },
  { radius: 0.215, reach: 0.74 },
  { radius: 0.115, reach: 0.6 },
]

const mix = (a: number, b: number, t: number) => a + (b - a) * t

/** Shoots out fast and draws back slowly. 0..1. */
const whip = (at: number) => (1 - (at % 1)) ** 2 * Math.min(1, (at % 1) * 9)

interface Standing {
  /** One per sheet. */
  paths: string[]
  /** Where the tongues end, the tallest one first. */
  tips: Point[]
}

/**
 * A standing flame. The tongues dance at their own pace and melt into one shape.
 * `rage` is 0 for a calm flame and 1 for an angry one. `fury` pulls an angry one together into a jet.
 */
export function standing(size: number, time: number, rage = 0, fury = 0): Standing {
  const calm = tongues.map((tongue, i) => {
    const at = time * tongue.pace + tongue.phase
    const stretch = 1 + Math.sin(at * 5.3) * 0.1 + Math.sin(at * 8.9) * 0.06
    const main = i === tongues.length - 1
    const middle = spine([tongue], 0, tongue.height * size * stretch, at)
    return {
      main,
      middle: grow(middle, main ? 1 + rage * (0.42 + fury * 0.06) : 1),
      width: tongue.width * size * (main ? 1 : 1 - rage * 0.25),
      at,
    }
  })
  const angry = (rage > 0.02 ? spikes : []).map((spike) => {
    const at = time * spike.pace + spike.phase
    const middle = spine([spike], 0, spike.height * size, at, spike.lean * (1 - fury * 0.45))
    return {
      main: false,
      middle: grow(middle, rage * (0.72 + whip(at * 2.3) * 0.55)),
      width: spike.width * size * Math.min(1, rage * 2),
      at,
    }
  })
  const parts = [...calm, ...angry]
  return {
    paths: sheets.map((sheet, i) => {
      const radius = mix(sheet.radius, lean[i]!.radius, rage)
      const reach = mix(sheet.reach, lean[i]!.reach, rage)
      // Only the middle tongue keeps its core, or they would melt into one big blob.
      const core = (main: boolean) => (main || i < sheets.length - 1 ? 1 : 1 - rage)
      return parts
        .filter(({ main }) => core(main) > 0.02)
        .map(({ main, middle, width, at }) => sheetPath(middle, { radius: radius * core(main), reach }, width, at, rage))
        .join('')
    }),
    tips: parts.map(({ middle }) => middle.at(-1)!).sort((a, b) => a.y - b.y),
  }
}

/** Stretches a tongue from where it stands. `spine` only knows whole steps, which would make quick changes jump. */
function grow(middle: Point[], by: number): Point[] {
  const [foot] = middle as [Point]
  return middle.map(({ x, y }) => ({ x: foot.x + (x - foot.x) * by, y: foot.y + (y - foot.y) * by }))
}
