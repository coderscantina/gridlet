<script setup lang="ts">
import { useIntersectionObserver } from '@vueuse/core'
import { computed, onBeforeUnmount, shallowRef, useTemplateRef, watch } from 'vue'
import { sheets, standing } from '@/lib/flame'
import { animate, prefersCalm, pull, type Spring } from '@/lib/motion'
import { cn } from '@/lib/utils'

/** Trail's flame, standing. It grows over the first week, freezes to ice with a freeze, and is grey without a streak. */
const props = defineProps<{ count: number; frozen?: boolean; embers?: boolean; class?: string }>()

const ice = ['#3d7ea6', '#68b0d6', '#a6daf1', '#f0fbff']
/** A moment in which the flame looks good when it doesn't move. */
const POSE = 1.35
const EMBERS = 7

const root = useTemplateRef('root')
const burning = computed(() => props.count > 0 && !props.frozen)
const height = computed(() => (burning.value ? 0.76 + Math.min(props.count, 7) * 0.035 : 0.9))

const paths = shallowRef<string[]>([])
const sparks = shallowRef<{ x: number; y: number; r: number }[]>([])
const size: Spring = { value: 0, velocity: 0 }
// Flames next to each other must not dance in step.
let time = Math.random() * 20
let stop: (() => void) | null = null

/** Embers rise one after the other, drift to the side and burn out. */
const emberAt = (i: number) => {
  const life = time * (0.42 + (i % 3) * 0.09) + i / EMBERS
  const t = life % 1
  const seed = Math.sin(Math.floor(life) * 12.9 + i * 78.2)
  return { x: seed * 0.3 + Math.sin(t * 5 + i) * 0.1, y: -0.35 - t * 1.25, r: 0.034 * Math.sin(Math.PI * t) }
}

function frame(dt: number) {
  time += dt
  pull(size, height.value, dt, 130, 11)
  paths.value = standing(Math.max(0.02, size.value), time)
  if (props.embers) sparks.value = Array.from({ length: EMBERS }, (_, i) => emberAt(i))
  return true
}

function pause() {
  stop?.()
  stop = null
}

const visible = shallowRef(false)
useIntersectionObserver(root, ([entry]) => (visible.value = entry!.isIntersecting))

watch(
  [burning, visible, height],
  () => {
    if (burning.value && !prefersCalm()) {
      if (visible.value) stop ??= animate(frame)
      else pause()
      return
    }
    pause()
    sparks.value = []
    size.value = 0
    paths.value = standing(height.value, POSE)
  },
  { immediate: true },
)
onBeforeUnmount(pause)
</script>

<template>
  <span ref="root" :class="cn('relative inline-block shrink-0', $props.class)" aria-hidden="true">
    <span
      v-if="count > 0"
      class="absolute -inset-1/2 rounded-full bg-radial to-70%"
      :class="frozen ? 'from-frost/20' : 'animate-glow from-flame/35'"
    />
    <svg viewBox="-0.55 -1.12 1.1 1.5" class="relative size-full overflow-visible">
      <template v-if="count > 0">
        <path v-for="(d, i) in paths" :key="i" :d="d" :fill="frozen ? ice[i] : sheets[i]!.color" />
        <circle v-for="(spark, i) in sparks" :key="`s${i}`" :cx="spark.x" :cy="spark.y" :r="spark.r" fill="#ffbe3d" />
      </template>
      <path v-else :d="paths[0]" class="fill-fg/15" />
    </svg>
  </span>
</template>
