import type { Point } from '@/lib/curve'

/** The way the puck slides and the shape it has meanwhile. Lengths in cells, times in seconds. */
/** Cells per second at full speed, and how long it takes to get there. */
const SPEED = 29
const RAMP = 0.045

/** How far a slide has come after `t`. */
export const distanceAt = (t: number) => SPEED * (t - RAMP * (1 - Math.exp(-t / RAMP)))

/** When a slide has come `distance` far. The reverse of `distanceAt`. */
export function timeAt(distance: number): number {
  let t = distance / SPEED + RAMP
  for (let i = 0; i < 12; i++) t -= (distanceAt(t) - distance) / Math.max(SPEED * (1 - Math.exp(-t / RAMP)), 1)
  return Math.max(0, t)
}

export const RADIUS = 0.41

/** The front of a stretched puck hardly gets smaller, the end behind it thins out. */
export const radiiAt = (stretch: number) => ({
  head: RADIUS * (1 - 0.14 * Math.min(1, stretch / 1.5)),
  tail: RADIUS * (1 - 0.74 * Math.min(1, stretch / 1.9)),
})

const n = (v: number) => Math.round(v * 1000) / 1000

/** Two discs with a skin around them that narrows between them, the further apart the more. */
export function gooPath(head: Point, tail: Point, size = 1): string {
  const d = Math.hypot(tail.x - head.x, tail.y - head.y)
  const radii = radiiAt(d)
  const [rh, rt] = [radii.head * size, radii.tail * size]
  if (d <= Math.max(0.01, rh - rt))
    return `M${n(head.x + rh)} ${n(head.y)}A${n(rh)} ${n(rh)} 0 1 0 ${n(head.x - rh)} ${n(head.y)}A${n(rh)} ${n(rh)} 0 1 0 ${n(head.x + rh)} ${n(head.y)}Z`

  const heading = Math.atan2(tail.y - head.y, tail.x - head.x)
  // Where the skin leaves the discs: between a straight line and where they meet.
  const straight = Math.acos((rh - rt) / d)
  const meet = (a: number, b: number) => (d < rh + rt ? Math.acos(Math.min(1, Math.max(-1, (a * a + d * d - b * b) / (2 * a * d)))) : 0)
  const tight = 1 - 0.4 * Math.min(1, d / 1.2)
  const [uh, ut] = [meet(rh, rt), meet(rt, rh)]
  const ah = uh + (straight - uh) * tight
  const at = Math.PI - ut - (Math.PI - ut - straight) * tight

  const on = (c: Point, r: number, angle: number): Point => ({ x: c.x + Math.cos(angle) * r, y: c.y + Math.sin(angle) * r })
  const [h1, h2] = [on(head, rh, heading + ah), on(head, rh, heading - ah)]
  const [t1, t2] = [on(tail, rt, heading + at), on(tail, rt, heading - at)]
  const pull = Math.min(tight * 2.4, Math.hypot(h1.x - t1.x, h1.y - t1.y) / (rh + rt)) * Math.min(1, (d * 2) / (rh + rt)) * 0.6
  const quarter = Math.PI / 2
  const c = [
    on(h1, rh * pull, heading + ah - quarter),
    on(t1, rt * pull, heading + at + quarter),
    on(t2, rt * pull, heading - at - quarter),
    on(h2, rh * pull, heading - ah + quarter),
  ].map(({ x, y }) => `${n(x)} ${n(y)}`)
  return [
    `M${n(h1.x)} ${n(h1.y)}C${c[0]} ${c[1]} ${n(t1.x)} ${n(t1.y)}`,
    `A${n(rt)} ${n(rt)} 0 ${at > quarter ? 1 : 0} 0 ${n(t2.x)} ${n(t2.y)}`,
    `C${c[2]} ${c[3]} ${n(h2.x)} ${n(h2.y)}A${n(rh)} ${n(rh)} 0 1 0 ${n(h1.x)} ${n(h1.y)}Z`,
  ].join('')
}
