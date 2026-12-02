import { animate, prefersCalm } from '@/lib/motion'

/**
 * Sparks, dust and confetti, all on one canvas above the page. It is there only while something flies,
 * so an idle board costs nothing. Nothing is drawn for reduced motion.
 */

/** `glow` and `spark` add up to light where they overlap, the others are solid. */
type Shape = 'glow' | 'spark' | 'drop' | 'shard' | 'confetti' | 'feather' | 'star'

type Range = readonly [min: number, max: number]

interface Look {
  shape: Shape
  /** CSS colours, or custom properties like `--a`. */
  colors: readonly string[]
  /** Runs through `colors` over its life instead of picking one, like a flame that cools. */
  cools?: boolean
  size: Range
  /** In ms. */
  life: Range
  /** Pixels per second. Negative flies inwards, for use with `radius`. */
  speed: Range
  /** Pixels per second squared. Negative rises. */
  gravity?: number
  /** Share of the speed lost per second. */
  drag?: number
}

interface Burst extends Look {
  count: number
  /** Direction in radians, 0 is right and a quarter turn is down. All around by default. */
  angle?: number
  /** How far around `angle`, in radians. */
  spread?: number
  /** Distance from the centre the particles start at. */
  radius?: number
}

interface Particle {
  look: Look
  color: string
  x: number
  y: number
  vx: number
  vy: number
  size: number
  age: number
  life: number
  turn: number
  spin: number
}

/** More than this can't be told apart, it only costs frames. */
const LIMIT = 700

let particles: Particle[] = []
let stage: { canvas: HTMLCanvasElement; g: CanvasRenderingContext2D } | null = null

const between = ([min, max]: Range) => min + Math.random() * (max - min)

/** Sends particles off from a point of `el`, given in 0..1 of its box. */
export function burst(el: Element | null | undefined, at: { x: number; y: number }, { count, angle, spread, radius = 0, ...look }: Burst) {
  if (!el?.isConnected || prefersCalm()) return
  const box = el.getBoundingClientRect()
  const style = getComputedStyle(el)
  const colors = look.colors.map((color) => (color.startsWith('--') ? style.getPropertyValue(color) : color))
  const own = { ...look, colors }
  const room = Math.min(count, LIMIT - particles.length)
  for (let i = 0; i < room; i++) {
    const direction = angle === undefined ? Math.random() * Math.PI * 2 : angle + (Math.random() - 0.5) * (spread ?? 1)
    const speed = between(look.speed)
    const [dx, dy] = [Math.cos(direction), Math.sin(direction)]
    particles.push({
      look: own,
      color: colors[look.cools ? 0 : Math.floor(Math.random() * colors.length)]!,
      x: box.left + at.x * box.width + dx * radius,
      y: box.top + at.y * box.height + dy * radius,
      vx: dx * speed,
      vy: dy * speed,
      size: between(look.size),
      age: 0,
      life: between(look.life),
      turn: Math.random() * Math.PI * 2,
      spin: (Math.random() - 0.5) * 14,
    })
  }
  if (particles.length) start()
}

/** Confetti for a solved board. */
export function celebrate(el: Element | null | undefined, at: { x: number; y: number }, colors: readonly string[]) {
  burst(el, at, {
    shape: 'confetti',
    colors,
    count: 150,
    size: [5, 12],
    life: [1600, 2600],
    speed: [180, 1000],
    angle: -Math.PI / 2,
    spread: Math.PI * 1.7,
    gravity: 1050,
    drag: 0.75,
  })
  burst(el, at, {
    shape: 'spark',
    colors: ['#ffffff', ...colors],
    count: 36,
    size: [2, 3.5],
    life: [350, 800],
    speed: [400, 1300],
    drag: 0.95,
  })
}

function start() {
  if (stage) return
  const canvas = document.createElement('canvas')
  const scale = Math.min(devicePixelRatio, 2)
  canvas.width = innerWidth * scale
  canvas.height = innerHeight * scale
  canvas.setAttribute('aria-hidden', 'true')
  Object.assign(canvas.style, { position: 'fixed', inset: '0', width: '100%', height: '100%', pointerEvents: 'none', zIndex: '60' })
  document.body.append(canvas)
  const g = canvas.getContext('2d')!
  g.scale(scale, scale)
  stage = { canvas, g }
  animate((dt) => {
    g.clearRect(0, 0, innerWidth, innerHeight)
    particles = particles.filter((p) => step(p, dt))
    for (const p of particles) paint(g, p)
    if (particles.length) return true
    canvas.remove()
    stage = null
    return false
  })
}

function step(p: Particle, dt: number) {
  const keep = (1 - (p.look.drag ?? 0)) ** dt
  p.vx *= keep
  p.vy = p.vy * keep + (p.look.gravity ?? 0) * dt
  p.x += p.vx * dt
  p.y += p.vy * dt
  p.turn += p.spin * dt
  p.age += dt * 1000
  return p.age < p.life && p.y < innerHeight + 40
}

/** Soft discs, drawn once per colour. A gradient per particle and frame would be too slow. */
const discs = new Map<string, HTMLCanvasElement>()
function discOf(color: string) {
  const known = discs.get(color)
  if (known) return known
  const disc = document.createElement('canvas')
  disc.width = disc.height = 64
  const g = disc.getContext('2d')!
  g.fillStyle = color
  // Rings of the same colour stack up to a falloff, without having to parse the colour for its transparent end.
  g.globalAlpha = 0.07
  for (let r = 32; r > 2; r -= 1.5) {
    g.beginPath()
    g.arc(32, 32, r, 0, Math.PI * 2)
    g.fill()
  }
  discs.set(color, disc)
  return disc
}

function paint(g: CanvasRenderingContext2D, p: Particle) {
  const { shape, colors, cools } = p.look
  const t = p.age / p.life
  const color = cools ? colors[Math.floor(t * colors.length)]! : p.color
  const bright = shape === 'glow' || shape === 'spark'
  g.save()
  g.globalCompositeOperation = bright ? 'lighter' : 'source-over'
  g.globalAlpha = shape === 'glow' ? 1 - t : Math.min(1, (1 - t) * 2.5)
  g.fillStyle = g.strokeStyle = color
  if (shape === 'spark') {
    g.lineWidth = p.size * (1 - t * 0.6)
    g.lineCap = 'round'
    g.beginPath()
    g.moveTo(p.x, p.y)
    g.lineTo(p.x - p.vx * 0.028, p.y - p.vy * 0.028)
    g.stroke()
    g.restore()
    return
  }
  g.translate(p.x, p.y)
  const s = p.size
  if (shape === 'glow') {
    const d = s * 2 * (1 - t * 0.65)
    g.drawImage(discOf(color), -d / 2, -d / 2, d, d)
  } else if (shape === 'drop') {
    // Stretched along its flight, and round when it is slow.
    const stretch = Math.min(1 + Math.hypot(p.vx, p.vy) / 500, 1.9)
    g.rotate(Math.atan2(p.vy, p.vx))
    g.beginPath()
    g.ellipse(0, 0, (s / 2) * stretch * (1 - t * 0.5), (s / 2 / stretch) * (1 - t * 0.5), 0, 0, Math.PI * 2)
    g.fill()
  } else {
    g.rotate(p.turn)
    g.beginPath()
    if (shape === 'shard') {
      g.moveTo(-s / 2, -s / 3)
      g.lineTo(s / 2, -s / 5)
      g.lineTo(s / 8, s / 2)
    } else if (shape === 'star') {
      for (let i = 0; i < 8; i++) {
        const r = i % 2 ? s * 0.2 : s * 0.6 * (1 - t * 0.5)
        g.lineTo(Math.cos((i * Math.PI) / 4) * r, Math.sin((i * Math.PI) / 4) * r)
      }
    } else if (shape === 'feather') {
      g.ellipse(0, 0, s, s * 0.32, 0, 0, Math.PI * 2)
    } else {
      // Turning around its long side as well makes paper flicker.
      g.scale(1, Math.cos(p.turn * 1.7))
      g.rect(-s / 2, -s / 4, s, s / 2)
    }
    g.fill()
  }
  g.restore()
}
