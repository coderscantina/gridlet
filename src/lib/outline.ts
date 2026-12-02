type Vec = readonly [x: number, y: number]

const right = ([x, y]: Vec): Vec => [-y, x]
const same = (a: Vec, b: Vec) => a[0] === b[0] && a[1] === b[1]

/**
 * SVG path around a group of `[row, column]` cells, one unit per cell, with rounded corners.
 * `inset` pulls it in, so neighbouring groups keep a gap. Holes come out as loops of their own.
 */
export function outline(cells: readonly (readonly [row: number, col: number])[], inset: number, radius: number): string {
  const filled = new Set(cells.map(String))
  const has = (r: number, c: number) => filled.has(`${r},${c}`)
  // Edges run clockwise, so the group is always on their right.
  const edges: { from: Vec; dir: Vec }[] = cells.flatMap(([r, c]) => [
    ...(has(r - 1, c) ? [] : [{ from: [c, r], dir: [1, 0] } as const]),
    ...(has(r, c + 1) ? [] : [{ from: [c + 1, r], dir: [0, 1] } as const]),
    ...(has(r + 1, c) ? [] : [{ from: [c + 1, r + 1], dir: [-1, 0] } as const]),
    ...(has(r, c - 1) ? [] : [{ from: [c, r + 1], dir: [0, -1] } as const]),
  ])
  const left = new Set(edges)
  let path = ''
  for (const first of edges) {
    if (!left.has(first)) continue
    const loop = [first]
    left.delete(first)
    for (let edge = first; ;) {
      const end: Vec = [edge.from[0] + edge.dir[0], edge.from[1] + edge.dir[1]]
      const options = [...left].filter((e) => same(e.from, end))
      // Two cells that only touch at a corner stay apart.
      const next = options.find((e) => same(e.dir, right(edge.dir))) ?? options[0]
      if (!next) break
      left.delete(next)
      loop.push(next)
      edge = next
    }
    const corners = loop.flatMap((edge, i) => {
      const before = loop.at(i - 1)!
      if (same(before.dir, edge.dir)) return []
      const [ax, ay] = right(before.dir)
      const [bx, by] = right(edge.dir)
      const x = edge.from[0] + (ax + bx) * inset
      const y = edge.from[1] + (ay + by) * inset
      const enter = [x - before.dir[0] * radius, y - before.dir[1] * radius]
      const leave = [x + edge.dir[0] * radius, y + edge.dir[1] * radius]
      return [`${enter.map(round).join(' ')}Q${round(x)} ${round(y)} ${leave.map(round).join(' ')}`]
    })
    path += `M${corners.join('L')}Z`
  }
  return path
}

const round = (n: number) => Math.round(n * 1000) / 1000
