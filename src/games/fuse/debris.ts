/**
 * The pieces a board started with, thrown out of its last tile. Lengths are in cells, time in seconds, y points down.
 * They bounce as discs, which is enough for small squares that come to rest upright.
 */
export interface Chunk {
  x: number
  y: number
  vx: number
  vy: number
  turn: number
  spin: number
  /** Seconds until it comes out. */
  wait: number
  /** Out of the last tile. From then on it can't fall back through it. */
  free: boolean
}

/** Side of a piece. */
export const SIDE = 0.62
const R = SIDE / 2 + 0.015
/** Half the last tile, which stays where it is. */
const CORE = 0.47
const GRAVITY = 28
const BOUNCE = 0.42
const STEP = 1 / 240
/** The slowest hit worth a sound. */
const AUDIBLE = 2.2
/** Nobody waits longer than this for a pile to come to rest. */
const PATIENCE = 4

/** `count` pieces that come out of `x`, `y` one after the other within `spread` seconds, in all upward directions. */
export function load(count: number, x: number, y: number, spread: number, random = Math.random): Chunk[] {
  return Array.from({ length: count }, (_, i) => {
    // The golden ratio keeps pieces that follow each other apart.
    const side = ((i * 0.618 + 0.25) % 1) * 2 - 1
    const angle = -Math.PI / 2 + side * 1.25
    const speed = 9.5 + random() * 4.5
    return {
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      turn: 0,
      spin: (random() - 0.5) * 22,
      wait: count > 1 ? (i / (count - 1)) * spread : 0,
      free: false,
    }
  })
}

/** Runs the pieces on a board of `size` cells, open at the top. `onHit` gets the speed of a hit, `onOut` the piece that comes out. */
export function simulate(
  chunks: Chunk[],
  size: number,
  onHit: (speed: number) => void = () => {},
  onOut: (index: number) => void = () => {},
) {
  const core = { x: chunks[0]?.x ?? 0, y: chunks[0]?.y ?? 0 }
  let time = 0
  let rest = 0

  /** Takes the speed against a surface away from a piece. `nx`, `ny` point out of the surface. */
  function bounce(c: Chunk, nx: number, ny: number) {
    const into = -(c.vx * nx + c.vy * ny)
    if (into <= 0) return
    if (into > AUDIBLE) onHit(into)
    const back = into * (1 + (into > 1 ? BOUNCE : 0))
    c.vx += nx * back
    c.vy += ny * back
    // The surface brakes, and makes the piece roll.
    const along = c.vx * -ny + c.vy * nx
    c.vx -= -ny * along * 0.04
    c.vy -= nx * along * 0.04
    c.spin += (along / R - c.spin) * 0.12
  }

  function step() {
    time += STEP
    const out = chunks.filter((c, i) => {
      if (c.wait < 0) return true
      c.wait -= STEP
      if (c.wait < 0) onOut(i)
      return c.wait < 0
    })
    for (const c of out) {
      c.vy += GRAVITY * STEP
      c.x += c.vx * STEP
      c.y += c.vy * STEP
      c.turn += c.spin * STEP
      const speed = Math.hypot(c.vx, c.vy)
      if (speed < 1.6) {
        // Slow pieces tip over onto their nearest side.
        const upright = (Math.round(c.turn / (Math.PI / 2)) * Math.PI) / 2
        c.spin += (upright - c.turn) * 260 * STEP
        c.spin *= 1 - 20 * STEP
        c.vx *= 1 - 5 * STEP
      }
      const gap = Math.hypot(c.x - core.x, c.y - core.y)
      if (gap > CORE + R) c.free = true
      else if (c.free) {
        const [nx, ny] = [(c.x - core.x) / gap, (c.y - core.y) / gap]
        c.x = core.x + nx * (CORE + R)
        c.y = core.y + ny * (CORE + R)
        bounce(c, nx, ny)
      }
    }
    for (let i = 0; i < out.length; i++)
      for (let k = i + 1; k < out.length; k++) {
        const [a, b] = [out[i]!, out[k]!]
        if (!a.free || !b.free) continue
        const dx = b.x - a.x
        const dy = b.y - a.y
        const gap = Math.hypot(dx, dy)
        if (gap >= R * 2 || !gap) continue
        const [nx, ny] = [dx / gap, dy / gap]
        const overlap = (R * 2 - gap) / 2
        a.x -= nx * overlap
        a.y -= ny * overlap
        b.x += nx * overlap
        b.y += ny * overlap
        const into = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny
        if (into <= 0) continue
        if (into > AUDIBLE) onHit(into)
        const push = (into * (1 + (into > 1 ? BOUNCE : 0))) / 2
        a.vx -= nx * push
        a.vy -= ny * push
        b.vx += nx * push
        b.vy += ny * push
      }
    // Last, so that nothing is pushed out of the board.
    for (const c of out) {
      if (c.y > size - R) {
        c.y = size - R
        bounce(c, 0, -1)
      }
      if (c.x < R) {
        c.x = R
        bounce(c, 1, 0)
      } else if (c.x > size - R) {
        c.x = size - R
        bounce(c, -1, 0)
      }
    }
  }

  let behind = 0
  /** Returns false once everything lies still. */
  return (dt: number) => {
    const before = chunks.map(({ x, y, turn }) => ({ x, y, turn }))
    for (behind += dt; behind >= STEP; behind -= STEP) step()
    // Measured by what moved: in a pile, gravity keeps giving pieces a speed that the ones below take away again.
    const slow = (c: Chunk, i: number) =>
      c.free && Math.hypot(c.x - before[i]!.x, c.y - before[i]!.y) < 0.2 * dt && Math.abs(c.turn - before[i]!.turn) < 0.4 * dt
    rest = chunks.every(slow) ? rest + dt : 0
    if (rest < 0.15 && time < PATIENCE) return true
    for (const c of chunks) c.turn = (Math.round(c.turn / (Math.PI / 2)) * Math.PI) / 2
    return false
  }
}
