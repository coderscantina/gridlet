import { onBeforeUnmount } from 'vue'
import { animate, prefersCalm } from '@/lib/motion'

/** Share of the heat lost per second. */
const COOLING = 0.68
/** Added per cell. About eight cells a second keep it at the top, two barely warm it. */
const PER_CELL = 0.14

/**
 * How fast the player draws, 0..1. It rises with every cell and cools down by itself.
 * `frame` runs while there is any, so a quiet board does nothing.
 */
export function useHeat(frame: (heat: number, dt: number) => void) {
  let heat = 0
  let stop: (() => void) | null = null

  function tick(dt: number) {
    heat *= (1 - COOLING) ** dt
    if (heat < 0.02) heat = 0
    frame(heat, dt)
    if (!heat) stop = null
    return heat > 0
  }
  onBeforeUnmount(() => stop?.())

  return {
    /** Returns the heat after `cells` more. */
    add(cells: number) {
      if (prefersCalm()) return 0
      heat = Math.min(1, heat + cells * PER_CELL)
      stop ??= animate(tick)
      return heat
    },
    /** Returns the heat there was. */
    quench() {
      const before = heat
      heat = 0
      return before
    },
  }
}
