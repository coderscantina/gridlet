<script setup lang="ts">
import { useEventListener, useIntersectionObserver } from '@vueuse/core'
import { computed, onBeforeUnmount, shallowRef, useTemplateRef, watch } from 'vue'
import { feedback } from '@/core/feedback'
import { burst } from '@/core/particles'
import { sheets, standing } from '@/lib/flame'
import { animate, prefersCalm, pull, type Spring } from '@/lib/motion'
import { cn } from '@/lib/utils'
import HapticSwitch from './HapticSwitch.vue'

/**
 * Trail's flame, standing. It grows over the first week, freezes to ice with a freeze, and is grey without a streak.
 * The large one throws embers, and gets angry when someone holds it.
 */
const props = defineProps<{ count: number; frozen?: boolean; large?: boolean; class?: string }>()

const ice = ['#3d7ea6', '#68b0d6', '#a6daf1', '#f0fbff']
const angry = ['#8f0d2c', '#e3122f', '#ff5426', '#ffd9a0']
/** A moment in which the flame looks good when it doesn't move. */
const POSE = 1.35
const EMBERS = 7
/** Seconds the flame can be held before it loses its temper. */
const PATIENCE = 1.3
/** A tap or the start of a scroll is shorter than this, and doesn't annoy it. */
const TAP = 0.15

const root = useTemplateRef('root')
const burning = computed(() => props.count > 0 && !props.frozen)
const height = computed(() => (burning.value ? 0.76 + Math.min(props.count, 7) * 0.035 : 0.9))

const paths = shallowRef<string[]>([])
const sparks = shallowRef<{ x: number; y: number; r: number }[]>([])
const size: Spring = { value: 0, velocity: 0 }
// Flames next to each other must not dance in step.
let time = Math.random() * 20
let stop: (() => void) | null = null

let held = false
/** Seconds since the press, or until the next growl. */
let heldFor = 0
let nextGrowl = 0
const anger: Spring = { value: 0, velocity: 0 }
const rage = shallowRef(0)
const shiver = shallowRef('')
const colors = computed(() =>
  props.frozen ? ice : sheets.map(({ color }, i) => `color-mix(in oklab, ${angry[i]} ${Math.round(rage.value * 100)}%, ${color})`),
)

/** Embers rise one after the other, drift to the side and burn out. */
const emberAt = (i: number) => {
  const life = time * (0.42 + (i % 3) * 0.09) + i / EMBERS
  const t = life % 1
  const seed = Math.sin(Math.floor(life) * 12.9 + i * 78.2)
  return { x: seed * 0.3 + Math.sin(t * 5 + i) * 0.1, y: -0.35 - t * 1.25, r: 0.034 * Math.sin(Math.PI * t) }
}

function spit(count: number, speed: number) {
  burst(
    root.value,
    { x: 0.5, y: 0.55 },
    {
      shape: 'spark',
      colors: ['#fff0b8', '#ffbe3d', '#ff5426', '#e3122f'],
      cools: true,
      count,
      size: [1.5, 3.5],
      life: [350, 900],
      speed: [speed * 0.3, speed],
      angle: -Math.PI / 2,
      spread: 2.6,
      gravity: 500,
      drag: 0.6,
    },
  )
}

function getAngry(dt: number) {
  const before = heldFor
  if (held) heldFor += dt
  const lost = held && heldFor >= PATIENCE
  const charge = held ? Math.min(1, Math.max(0, heldFor - TAP) / (PATIENCE - TAP)) : 0
  if (lost) pull(anger, 1, dt, 260, 15)
  else pull(anger, charge ** 2 * 0.5, dt, 50, 13)
  rage.value = Math.min(1, Math.max(0, anger.value))

  if (lost && before < PATIENCE) {
    feedback.erupt()
    spit(46, 620)
    size.velocity += 5
    // The eruption has a vibration of its own, the next growl would cut it off.
    nextGrowl = heldFor + 0.45
  } else if (held && heldFor >= nextGrowl) {
    feedback.growl(lost ? 0.7 + Math.random() * 0.3 : charge * 0.7)
    if (lost) spit(5, 380)
    nextGrowl = heldFor + (lost ? 0.11 + Math.random() * 0.09 : 0.2 - charge * 0.1)
  }
  const shake = (charge ** 2 * 0.5 + rage.value * 0.5) * 0.045
  const jolt = () => ((Math.random() - 0.5) * shake).toFixed(3)
  shiver.value = shake > 0.001 ? `translate(${jolt()} ${jolt()})` : ''
  // It draws itself in before it goes off.
  return lost ? 1.32 : 1 - charge * 0.14
}

function frame(dt: number) {
  const swell = props.large ? getAngry(dt) : 1
  time += dt * (1 + rage.value * 0.9)
  pull(size, height.value * swell, dt, 130, 11)
  paths.value = standing(Math.max(0.02, size.value), time, rage.value)
  if (props.large) sparks.value = Array.from({ length: EMBERS }, (_, i) => emberAt(i))
  return true
}

function hold(e: PointerEvent) {
  if (!stop || !e.isPrimary || e.button) return
  held = true
  heldFor = 0
  nextGrowl = TAP
}
const release = () => void (held = false)
useEventListener(window, ['pointerup', 'pointercancel', 'blur'], release)

function pause() {
  stop?.()
  stop = null
  held = false
  anger.value = anger.velocity = rage.value = 0
  shiver.value = ''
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
  <span
    ref="root"
    :class="
      cn(
        'relative inline-block shrink-0',
        large && 'touch-pan-y select-none [-webkit-touch-callout:none] [&_input]:touch-pan-y [&>span]:touch-pan-y',
        $props.class,
      )
    "
    aria-hidden="true"
    v-on="large ? { pointerdown: hold, contextmenu: (e: Event) => e.preventDefault() } : {}"
  >
    <span
      v-if="count > 0"
      class="pointer-events-none absolute -inset-1/2 rounded-full bg-radial to-70%"
      :class="frozen ? 'from-frost/20' : 'animate-glow from-flame/35'"
    />
    <span
      v-if="rage"
      class="pointer-events-none absolute -inset-full rounded-full bg-radial from-[#e3122f]/55 to-70%"
      :style="{ opacity: rage }"
    />
    <svg viewBox="-0.55 -1.12 1.1 1.5" class="pointer-events-none relative size-full overflow-visible">
      <g v-if="count > 0" :transform="shiver">
        <path v-for="(d, i) in paths" :key="i" :d="d" :style="{ fill: colors[i] }" />
        <circle v-for="(spark, i) in sparks" :key="`s${i}`" :cx="spark.x" :cy="spark.y" :r="spark.r" fill="#ffbe3d" />
      </g>
      <path v-else :d="paths[0]" class="fill-fg/15" />
    </svg>
    <HapticSwitch v-if="large && burning" />
  </span>
</template>
