<script setup lang="ts">
import { computed } from 'vue'
import { useRotation } from '@/core/rotation'
import { useRun } from '@/core/run'

/** One per daily the player aims for: the solved ones first, whichever games they are. */
const props = defineProps<{ day: string }>()
const { goal } = useRotation()
const { solved } = useRun()
const segments = computed(() => {
  const done = solved(props.day)
  return Array.from({ length: Math.max(goal(props.day), done.length) }, (_, i) => done[i]?.accent)
})
</script>

<template>
  <div class="flex gap-1.5" aria-hidden="true">
    <span
      v-for="(accent, i) in segments"
      :key="i"
      class="h-2.5 rounded-full transition-all duration-700"
      :class="segments.length > 4 ? 'w-6' : 'w-10'"
      :style="{ background: accent ? `linear-gradient(90deg, ${accent[0]}, ${accent[1]})` : 'var(--color-raised)' }"
    />
  </div>
</template>
