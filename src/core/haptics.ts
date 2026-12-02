import { isIOS } from '@/lib/platform'
import { useSettings } from './settings'

/** On/off durations in ms, like `navigator.vibrate`: buzz, pause, buzz, … */
export type Pattern = readonly number[]

export const hapticsSupported = 'vibrate' in navigator || isIOS

/**
 * iOS has no Vibration API, and since 26.5 scripted clicks on a switch control no longer tick.
 * What still ticks is a finger on a real switch: once when it lifts, and while it is held
 * (after 200 ms) each time it crosses the switch's middle. `HapticSwitch` lays an invisible switch
 * over a touch target. It is 12 targets wide and slides by 7, so the finger is always on the left
 * half in one position and on the right half in the other. Sliding it makes the finger cross.
 */
let held: HTMLInputElement | null = null
let onRight = false
/** One crossing per touchmove: a second slide before WebKit looks would cancel the first. */
let crossing = false

function slide(el: HTMLInputElement) {
  el.style.left = onRight ? '-1000%' : '-300%'
}

/** Touch events, not pointer events: the boards capture the pointer, touches stay with the switch. */
export const switchTouch = {
  start(e: TouchEvent) {
    if (e.targetTouches.length !== 1) return
    held = e.currentTarget as HTMLInputElement
    onRight = held.checked
    crossing = false
    slide(held)
  },
  /** WebKit compares finger and switch right after this event's listeners ran. */
  move() {
    crossing = false
  },
  /** Setting `checked` ends WebKit's drag tracking, so the lift always counts as a tap and ticks. */
  end(e: TouchEvent) {
    if (!held || e.targetTouches.length) return
    held.checked = !held.checked
    held = null
  },
}

/** Plays the pattern on Android. On iOS it is a single tick, and only while a finger is down on a `HapticSwitch`. */
export function haptic(pattern: Pattern) {
  if (!useSettings().value.haptics) return
  if ('vibrate' in navigator) navigator.vibrate([...pattern])
  else if (held && !crossing) {
    crossing = true
    onRight = !onRight
    slide(held)
    // WebKit reads the last layout, so make sure it has the new position.
    held.getBoundingClientRect()
  }
}
