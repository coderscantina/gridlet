import { SEAL_SIZE, type Seal } from './seal'
import { outline } from './outline'

/** The square pictures that go with a shared result. Drawn on a canvas, so they need no server. */

const SIZE = 1080
const PAD = 84
const FG = '#f3f0ea'
const INK = '#121316'
const RAISED = '#25272c'

interface Picture {
  colors: readonly [string, string]
  title: string
  subtitle: string
  time: string
  /** One short line next to the time. */
  note: string
  /** Draws into a square of this size at the origin. */
  motif: (g: CanvasRenderingContext2D, size: number, gradient: (size: number) => CanvasGradient) => void
  footer: string
}

const font = (weight: number, size: number) => `${weight} ${size}px "Bricolage Grotesque Variable", sans-serif`

/** The mark from `GridletMark.vue`, 24 by 24. */
function drawMark(g: CanvasRenderingContext2D) {
  g.fillStyle = 'rgb(243 240 234 / 0.35)'
  for (let i = 0; i < 9; i++) {
    g.beginPath()
    g.arc(4 + (i % 3) * 8, 4 + Math.floor(i / 3) * 8, 2, 0, Math.PI * 2)
    g.fill()
  }
  g.strokeStyle = g.fillStyle = '#f5a03c'
  g.lineWidth = 3.2
  g.lineCap = g.lineJoin = 'round'
  g.stroke(new Path2D('M4 4h16v8h-8v8'))
  g.beginPath()
  g.arc(12, 20, 3.2, 0, Math.PI * 2)
  g.fill()
}

export async function drawPicture({ colors, title, subtitle, time, note, motif, footer }: Picture): Promise<Blob> {
  await Promise.all([document.fonts.load(font(800, 80)), document.fonts.load(font(600, 40))])
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = SIZE
  const g = canvas.getContext('2d')!
  const gradient = (size: number) => {
    const fill = g.createLinearGradient(0, 0, size, size)
    colors.forEach((color, i) => fill.addColorStop(i, color))
    return fill
  }

  g.fillStyle = INK
  g.fillRect(0, 0, SIZE, SIZE)
  g.globalAlpha = 0.22
  g.fillStyle = gradient(SIZE)
  g.fillRect(0, 0, SIZE, SIZE)
  g.globalAlpha = 1
  const fade = g.createLinearGradient(0, 0, 0, SIZE)
  fade.addColorStop(0, 'rgb(18 19 22 / 0)')
  fade.addColorStop(0.75, INK)
  g.fillStyle = fade
  g.fillRect(0, 0, SIZE, SIZE)

  g.save()
  g.translate(PAD, PAD)
  g.scale(4, 4)
  drawMark(g)
  g.restore()
  g.textBaseline = 'alphabetic'
  g.fillStyle = FG
  g.font = font(800, 76)
  g.fillText(title, PAD + 130, PAD + 58)
  g.font = font(600, 36)
  g.globalAlpha = 0.72
  g.fillText(subtitle, PAD + 130, PAD + 108)
  g.globalAlpha = 1

  const size = 480
  g.save()
  g.translate((SIZE - size) / 2, 270)
  motif(g, size, gradient)
  g.restore()

  g.save()
  g.translate(PAD, SIZE - PAD - 64)
  g.fillStyle = gradient(420)
  g.font = font(800, 150)
  g.fillText(time, 0, 0)
  g.restore()
  g.fillStyle = FG
  g.font = font(600, 42)
  g.textAlign = 'right'
  g.fillText(note, SIZE - PAD, SIZE - PAD - 64)
  g.globalAlpha = 0.72
  g.font = font(600, 36)
  g.fillText(footer, SIZE - PAD, SIZE - PAD)
  return new Promise((resolve, reject) => canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('No picture'))), 'image/png'))
}

export const sealMotif =
  ({ pairs }: Seal, level: number): Picture['motif'] =>
  (g, size, gradient) => {
    const filled = Math.floor(level * pairs.length)
    g.scale(size / SEAL_SIZE, size / SEAL_SIZE)
    const shape = (from: typeof pairs) =>
      new Path2D(
        outline(
          from.flatMap((pair) => pair.cells),
          0.04,
          0.24,
        ),
      )
    g.fillStyle = RAISED
    g.fill(shape(pairs))
    g.fillStyle = gradient(SEAL_SIZE)
    g.fill(shape(pairs.slice(0, filled)))
  }

/** The ten steps of a run as tiles in two rows. A drop marks a correction, a bulb a hint. */
export const trackMotif =
  (track: string): Picture['motif'] =>
  (g, size, gradient) => {
    const wide = size * 1.7
    const gap = 18
    const tile = (wide - gap * 4) / 5
    g.translate((size - wide) / 2, (size - tile * 2 - gap) / 2)
    const fill = gradient(wide)
    ;[...track].forEach((mark, i) => {
      const [x, y] = [(i % 5) * (tile + gap), Math.floor(i / 5) * (tile + gap)]
      g.fillStyle = mark === '.' ? fill : RAISED
      g.beginPath()
      g.roundRect(x, y, tile, tile, tile * 0.24)
      g.fill()
      if (mark === '.') return
      g.save()
      g.translate(x + tile / 2, y + tile / 2)
      g.scale(tile / 48, tile / 48)
      g.fillStyle = mark === 'h' ? '#f5a03c' : FG
      g.fill(
        new Path2D(
          mark === 'h'
            ? 'M0-13A9 9 0 0 0-5 3.5V6H5V3.5A9 9 0 0 0 0-13ZM-4.5 8H4.5V10H-4.5ZM-3 12H3A3 3 0 0 1-3 12Z'
            : 'M0-13C4-6 8-2 8 4A8 8 0 0 1-8 4C-8-2-4-6 0-13Z',
        ),
      )
      g.restore()
    })
  }
