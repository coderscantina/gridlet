import { isIOS } from '@/lib/platform'
import { useSettings } from './settings'

/** On/off durations in ms, like `navigator.vibrate`: buzz, pause, buzz, … */
export type Pattern = readonly number[]

/**
 * Safari has no Vibration API, but toggling a native switch control plays a system haptic tick
 * (iOS 18+). One tick is one fixed tap, so longer buzzes become a quick run of ticks.
 */
function tick() {
  const label = document.createElement('label')
  label.ariaHidden = 'true'
  label.style.display = 'none'
  const input = document.createElement('input')
  input.type = 'checkbox'
  input.setAttribute('switch', '')
  label.append(input)
  document.head.append(label)
  label.click()
  label.remove()
}

const TICK_MS = 40

function tickPattern(pattern: Pattern) {
  let at = 0
  pattern.forEach((ms, i) => {
    if (i % 2 === 0) for (let t = 0; t < Math.max(ms, 1); t += TICK_MS) setTimeout(tick, at + t)
    at += ms
  })
}

export const hapticsSupported = 'vibrate' in navigator || isIOS

export function haptic(pattern: Pattern) {
  if (!useSettings().value.haptics) return
  if ('vibrate' in navigator) navigator.vibrate([...pattern])
  else if (isIOS) tickPattern(pattern)
}
