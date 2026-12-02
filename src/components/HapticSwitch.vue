<script setup lang="ts">
import { switchTouch } from '@/core/haptics'
import { useSettings } from '@/core/settings'
import { isIOS } from '@/lib/platform'

/**
 * Lets iOS tick when its parent is touched (see `core/haptics`). Put it last inside a positioned
 * element. Pointer events and clicks bubble to the parent as usual.
 */
defineProps<{
  /** Tick even while vibration is turned off, for the control that turns it on. */
  force?: boolean
}>()

const settings = useSettings()
</script>

<template>
  <span v-if="isIOS && (force || settings.haptics)" class="absolute inset-0 z-40 touch-none overflow-clip" aria-hidden="true">
    <input
      type="checkbox"
      switch
      tabindex="-1"
      class="absolute inset-y-0 -left-[300%] m-0 h-full w-[1200%] max-w-none touch-none opacity-0"
      @touchstart.passive="switchTouch.start"
      @touchmove.passive="switchTouch.move"
      @touchend.passive="switchTouch.end"
      @touchcancel.passive="switchTouch.end"
    />
  </span>
</template>
