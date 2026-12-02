/** For animations that run in script. Those in CSS are switched off in `styles.css`. */
export const prefersCalm = () => matchMedia('(prefers-reduced-motion: reduce)').matches

/** Runs `frame` with the seconds since the last one, until it returns false. */
export function animate(frame: (dt: number) => boolean) {
  let last = performance.now()
  let id = requestAnimationFrame(function next(now) {
    // A tab that was in the background must not jump ahead.
    const dt = Math.min(Math.max(now - last, 0), 50) / 1000
    last = now
    if (frame(dt)) id = requestAnimationFrame(next)
  })
  return () => cancelAnimationFrame(id)
}

export interface Spring {
  value: number
  velocity: number
}

/** Below this, in the spring's own unit, it counts as still. */
const STILL = 0.001

/** Moves a spring towards `target`. Returns false once it has settled there. */
export function pull(spring: Spring, target: number, dt: number, stiffness: number, damping: number) {
  // Small steps keep stiff springs stable when a frame takes long.
  const steps = Math.max(1, Math.ceil(dt / 0.006))
  for (let i = 0; i < steps; i++) {
    spring.velocity += ((target - spring.value) * stiffness - spring.velocity * damping) * (dt / steps)
    spring.value += spring.velocity * (dt / steps)
  }
  if (Math.abs(target - spring.value) > STILL || Math.abs(spring.velocity) > STILL * 20) return true
  spring.value = target
  spring.velocity = 0
  return false
}
