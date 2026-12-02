export interface Point {
  x: number
  y: number
}

const n = (v: number) => Math.round(v * 1000) / 1000

/** Smooth closed curve around `points`, through the middles between them. */
export function closed(points: readonly Point[]): string {
  const middle = (a: Point, b: Point) => `${n((a.x + b.x) / 2)} ${n((a.y + b.y) / 2)}`
  return `M${middle(points.at(-1)!, points[0]!)}${points.map((p, i) => `Q${n(p.x)} ${n(p.y)} ${middle(p, points[(i + 1) % points.length]!)}`).join('')}Z`
}
