<script setup lang="ts">
import { inject, onBeforeUnmount, onMounted, ref, useTemplateRef } from 'vue'
import { burst } from '@/core/particles'
import { prefersCalm } from '@/lib/motion'
import { stillEmblems } from './still'

/**
 * Stage for the drawing above a result, 100 by 100. `#emblem` is the game's gradient.
 * `impact` is the moment it all comes together, in ms, and `at` where that is.
 */
const props = withDefaults(defineProps<{ impact: number; at?: { x: number; y: number }; force?: number }>(), {
  at: () => ({ x: 50, y: 50 }),
  force: 1,
})
const root = useTemplateRef('root')
const hit = ref(false)
const still = inject(stillEmblems, false)
let timer = 0

onMounted(() => {
  if (still || prefersCalm()) return
  timer = window.setTimeout(() => {
    hit.value = true
    burst(
      root.value,
      { x: props.at.x / 100, y: props.at.y / 100 },
      {
        shape: 'spark',
        colors: ['--a', '--b', '#ffffff'],
        count: Math.round(22 * props.force),
        size: [1.5, 3],
        life: [260, 620],
        speed: [120, 420 * props.force],
        drag: 0.88,
      },
    )
  }, props.impact)
})
onBeforeUnmount(() => clearTimeout(timer))
</script>

<template>
  <div ref="root" class="relative aspect-square" :class="still && 'still'" aria-hidden="true">
    <span v-if="!still" class="absolute -inset-1/3 animate-glow rounded-full bg-radial from-(--a)/40 to-70%" />
    <span
      v-if="hit"
      class="absolute size-full -translate-1/2 animate-shockwave rounded-full shadow-[inset_0_0_0_2px_var(--a)]"
      :style="{ left: `${at.x}%`, top: `${at.y}%`, '--reach': 1 + force * 0.7 }"
    />
    <svg viewBox="0 0 100 100" class="relative size-full overflow-visible">
      <defs>
        <linearGradient id="emblem" gradientUnits="userSpaceOnUse" x1="15" y1="15" x2="85" y2="85">
          <stop stop-color="var(--a)" />
          <stop offset="1" stop-color="var(--b)" />
        </linearGradient>
      </defs>
      <slot />
    </svg>
  </div>
</template>
