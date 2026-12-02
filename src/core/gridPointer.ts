export interface GridPoint {
  /** Position in cell units, clamped into the grid. */
  x: number
  y: number
  cell: number
  /** False near a cell's edge, so diagonal swipes don't clip the wrong neighbour. */
  settled: boolean
}

const clamp = (v: number, max: number) => Math.min(Math.max(v, 0), max - 1e-6)

/**
 * Maps a pointer to the grid. Positions outside the element snap to the nearest edge cell,
 * so a drag that overshoots the board keeps tracking instead of stalling.
 */
export function pointOnGrid(el: HTMLElement, e: PointerEvent, rows: number, cols: number, inset = 0.18): GridPoint {
  const box = el.getBoundingClientRect()
  const rawX = ((e.clientX - box.left) / box.width) * cols
  const rawY = ((e.clientY - box.top) / box.height) * rows
  const x = clamp(rawX, cols)
  const y = clamp(rawY, rows)
  // The grid's outer edges have no neighbour to clip.
  const inside = (v: number, max: number) => (v < 1 || v % 1 >= inset) && (v >= max - 1 || v % 1 <= 1 - inset)
  const settled = inside(x, cols) && inside(y, rows)
  return { x, y, cell: Math.floor(y) * cols + Math.floor(x), settled }
}

/**
 * Cells a straight segment enters, in order, each sharing an edge with the one before
 * (start cell excluded). Lets a fast swipe count every cell the finger actually crossed.
 */
export function cellsAlong(from: { x: number; y: number }, to: { x: number; y: number }, cols: number): number[] {
  let cx = Math.floor(from.x)
  let cy = Math.floor(from.y)
  const ex = Math.floor(to.x)
  const ey = Math.floor(to.y)
  const dx = to.x - from.x
  const dy = to.y - from.y
  const stepX = Math.sign(dx)
  const stepY = Math.sign(dy)
  const deltaX = stepX ? Math.abs(1 / dx) : Infinity
  const deltaY = stepY ? Math.abs(1 / dy) : Infinity
  let nextX = stepX > 0 ? (cx + 1 - from.x) / dx : stepX < 0 ? (from.x - cx) / -dx : Infinity
  let nextY = stepY > 0 ? (cy + 1 - from.y) / dy : stepY < 0 ? (from.y - cy) / -dy : Infinity
  const out: number[] = []
  while ((cx !== ex || cy !== ey) && out.length < 256) {
    if (nextX < nextY) {
      cx += stepX
      nextX += deltaX
    } else {
      cy += stepY
      nextY += deltaY
    }
    out.push(cy * cols + cx)
  }
  return out
}

/** Where a drag is, and how far its cells have been reported. */
export interface Track {
  x: number
  y: number
  /** The last cell reported. */
  last: number
  /** A cell the finger is in without having settled there. */
  held: number | null
}

/**
 * Moves the track to `point` and returns the cells entered on the way, each sharing an edge with the one
 * before. A cell the finger only grazes counts once the finger goes on from there, so a rounded corner
 * keeps its corner cell, and not at all when the finger turns back.
 */
export function advance(track: Track, point: GridPoint, cols: number): number[] {
  const cells = cellsAlong(track, point, cols)
  if (track.held !== null && cells[0] === track.last) cells.shift()
  else if (track.held !== null) cells.unshift(track.held)
  track.held = point.settled ? null : (cells.pop() ?? null)
  track.last = cells.at(-1) ?? track.last
  track.x = point.x
  track.y = point.y
  return cells
}

/** Pointer samples since the last event, so a fast flick between frames still traces its real path. */
export const samples = (e: PointerEvent): PointerEvent[] => {
  const coalesced = e.getCoalescedEvents?.() ?? []
  return coalesced.length ? coalesced : [e]
}

/** Mix two CSS colors; t in 0..1. */
export const mix = (a: string, b: string, t: number) => `color-mix(in oklch, ${a} ${Math.round((1 - t) * 100)}%, ${b})`

/** Blends a colour into a neutral one. Unlike `mix`, Safari doesn't drift towards the neutral's hue on the way. */
export const shade = (color: string, neutral: string, t: number) =>
  `color-mix(in oklab, ${color} ${Math.round((1 - t) * 100)}%, ${neutral})`

export const palette = [
  '#fb923c',
  '#22d3ee',
  '#a78bfa',
  '#f472b6',
  '#a3e635',
  '#facc15',
  '#60a5fa',
  '#34d399',
  '#f87171',
  '#c084fc',
  '#2dd4bf',
  '#fbbf24',
]
