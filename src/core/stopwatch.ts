import { useDocumentVisibility, useIntervalFn } from '@vueuse/core'
import { ref } from 'vue'

/** Counts only while running and while the tab is visible. */
export function useStopwatch(initialMs = 0) {
  const elapsed = ref(initialMs)
  const running = ref(true)
  const visibility = useDocumentVisibility()
  let last = performance.now()

  const sync = () => {
    const now = performance.now()
    if (running.value && visibility.value === 'visible') elapsed.value += now - last
    last = now
  }
  useIntervalFn(sync, 200)

  return {
    elapsed,
    stop() {
      sync()
      running.value = false
    },
  }
}
