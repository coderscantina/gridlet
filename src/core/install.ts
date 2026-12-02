import { createGlobalState, useEventListener, useMediaQuery } from '@vueuse/core'
import { computed, shallowRef } from 'vue'
import { isIOS } from '@/lib/platform'

/**
 * How Gridlet can be installed here: Chromium's own prompt, Safari's manual "Add to Home Screen",
 * or nothing when it already runs installed. Call once at startup so the early prompt event is caught.
 */
export const useInstall = createGlobalState(() => {
  const deferred = shallowRef<BeforeInstallPromptEvent | null>(null)
  const installedDisplay = useMediaQuery('(display-mode: standalone), (display-mode: fullscreen)')

  useEventListener(window, 'beforeinstallprompt', (e) => {
    e.preventDefault()
    deferred.value = e
  })
  useEventListener(window, 'appinstalled', () => (deferred.value = null))

  const mode = computed(() => {
    if (installedDisplay.value || navigator.standalone) return null
    if (deferred.value) return 'prompt'
    return isIOS ? 'ios' : null
  })

  async function prompt() {
    const event = deferred.value
    if (!event) return
    await event.prompt()
    await event.userChoice
    deferred.value = null
  }

  return { mode, prompt }
})
