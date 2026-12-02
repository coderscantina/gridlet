import { pull, type Spring } from './motion'

/** Seconds a flame can be held before it erupts, and how much longer until it burns blue. */
export const PATIENCE = 1.3
export const BLAZE_AFTER = 3
/** A tap or the start of a scroll is shorter than this, and doesn't annoy it. */
const TAP = 0.15
/** After it was let go it stays small for a while, and flares up again at these times. */
const SULK = 2.3
const FLARES = [0.75, 1.45]

/** `growl` comes again and again, the others once. */
export type Outburst = 'growl' | 'erupt' | 'blaze' | 'flare'

const share = (value: number) => Math.min(1, Math.max(0, value))

/** The mood of a flame that someone holds: it gets annoyed, erupts, burns blue, and sulks when it is let go. */
export function createTemper() {
  const rage: Spring = { value: 0, velocity: 0 }
  const fury: Spring = { value: 0, velocity: 0 }
  let held = false
  let heldFor = 0
  let nextGrowl = 0
  /** Seconds since it was let go in anger. */
  let sulking = SULK

  return {
    /** 0 is calm, 1 is angry. */
    get rage() {
      return share(rage.value)
    },
    /** 0 is red, 1 is blue. Always 0 for a flame that hasn't erupted. */
    get fury() {
      return share(fury.value)
    },
    hold() {
      held = true
      heldFor = 0
      nextGrowl = TAP
      sulking = SULK
    },
    /** Says whether there was anger to let go of. */
    release() {
      const angry = held && heldFor >= PATIENCE
      held = false
      if (angry) sulking = 0
      return angry
    },
    calm() {
      held = false
      sulking = SULK
      rage.value = rage.velocity = fury.value = fury.velocity = 0
    },
    /**
     * `swell` is how big the flame wants to be, `strain` how close it is to its next outburst,
     * and `outbursts` is what happened in these `dt` seconds.
     */
    step(dt: number): { swell: number; strain: number; outbursts: Outburst[] } {
      const outbursts: Outburst[] = []
      if (!held) {
        const before = sulking
        sulking += dt
        if (FLARES.some((at) => before < at && sulking >= at)) {
          outbursts.push('flare')
          rage.velocity += 3.5
        }
        pull(rage, 0, dt, 50, 13)
        // Faster than the rage, so it turns red again before it turns orange.
        pull(fury, 0, dt, 500, 45)
        return { swell: sulking < SULK ? 0.6 : 1, strain: 0, outbursts }
      }

      const before = heldFor
      heldFor += dt
      const passed = (at: number) => before < at && heldFor >= at
      const angry = heldFor >= PATIENCE
      const blue = heldFor >= PATIENCE + BLAZE_AFTER
      const strain = blue ? 0 : share(angry ? (heldFor - PATIENCE) / BLAZE_AFTER : (heldFor - TAP) / (PATIENCE - TAP))
      if (angry) pull(rage, 1, dt, 260, 15)
      else pull(rage, strain ** 2 * 0.4, dt, 50, 13)
      if (angry) pull(fury, blue ? 1 : strain ** 5 * 0.3, dt, 200, 16)

      if (passed(PATIENCE)) outbursts.push('erupt')
      if (passed(PATIENCE + BLAZE_AFTER)) outbursts.push('blaze')
      // An outburst has a vibration of its own, the next growl would cut it off.
      if (outbursts.length) nextGrowl = heldFor + 0.45
      else if (heldFor >= nextGrowl) {
        outbursts.push('growl')
        nextGrowl = heldFor + (blue ? 0.085 : angry ? 0.2 - strain * 0.09 + Math.random() * 0.06 : 0.2 - strain * 0.1)
      }
      // It draws itself in before it goes off.
      return { swell: (blue ? 1.3 : angry ? 1.16 : 1) - strain ** 2 * 0.14, strain, outbursts }
    },
  }
}
