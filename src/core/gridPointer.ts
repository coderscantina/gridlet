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
  const fx = x === rawX ? x % 1 : 0.5
  const fy = y === rawY ? y % 1 : 0.5
  const settled = fx >= inset && fx <= 1 - inset && fy >= inset && fy <= 1 - inset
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

/** Pointer samples since the last event, so a fast flick between frames still traces its real path. */
export const samples = (e: PointerEvent): PointerEvent[] => {
  const coalesced = e.getCoalescedEvents?.() ?? []
  return coalesced.length ? coalesced : [e]
}

/** Mix two CSS colors; t in 0..1. */
export const mix = (a: string, b: string, t: number) => `color-mix(in oklch, ${a} ${Math.round((1 - t) * 100)}%, ${b})`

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
