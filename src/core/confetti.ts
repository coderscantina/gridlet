interface Particle {
  x: number
  y: number
  vx: number
  vy: number
  size: number
  rotation: number
  spin: number
  color: string
  shape: 0 | 1
}

/** Full-screen confetti burst from a point. No-op for reduced motion. */
export function celebrate(colors: readonly string[], origin?: { x: number; y: number }) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
  const canvas = document.createElement('canvas')
  const dpr = Math.min(devicePixelRatio, 2)
  canvas.width = innerWidth * dpr
  canvas.height = innerHeight * dpr
  Object.assign(canvas.style, { position: 'fixed', inset: '0', width: '100%', height: '100%', pointerEvents: 'none', zIndex: '60' })
  document.body.append(canvas)
  const g = canvas.getContext('2d')!
  g.scale(dpr, dpr)

  const ox = origin?.x ?? innerWidth / 2
  const oy = origin?.y ?? innerHeight / 2
  const particles: Particle[] = Array.from({ length: 180 }, () => {
    const angle = Math.random() * Math.PI * 2
    const speed = 4 + Math.random() * 11
    return {
      x: ox,
      y: oy,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 6,
      size: 5 + Math.random() * 7,
      rotation: Math.random() * Math.PI,
      spin: (Math.random() - 0.5) * 0.4,
      color: colors[Math.floor(Math.random() * colors.length)]!,
      shape: Math.random() < 0.5 ? 0 : 1,
    }
  })

  const started = performance.now()
  const frame = (now: number) => {
    const t = now - started
    g.clearRect(0, 0, innerWidth, innerHeight)
    g.globalAlpha = Math.max(0, 1 - t / 2400)
    for (const p of particles) {
      p.vy += 0.32
      p.vx *= 0.985
      p.vy *= 0.985
      p.x += p.vx
      p.y += p.vy
      p.rotation += p.spin
      g.save()
      g.translate(p.x, p.y)
      g.rotate(p.rotation)
      g.fillStyle = p.color
      if (p.shape === 0) g.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2)
      else {
        g.beginPath()
        g.arc(0, 0, p.size / 3, 0, Math.PI * 2)
        g.fill()
      }
      g.restore()
    }
    if (t < 2400) requestAnimationFrame(frame)
    else canvas.remove()
  }
  requestAnimationFrame(frame)
}
