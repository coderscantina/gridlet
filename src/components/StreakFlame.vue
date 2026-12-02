<script setup lang="ts">
import { useEventListener, useIntersectionObserver } from '@vueuse/core'
import { computed, onBeforeUnmount, shallowRef, useTemplateRef, watch } from 'vue'
import { feedback } from '@/core/feedback'
import { burst } from '@/core/particles'
import type { Point } from '@/lib/curve'
import { sheets, standing } from '@/lib/flame'
import { animate, prefersCalm, pull, type Spring } from '@/lib/motion'
import { createTemper } from '@/lib/temper'
import { cn } from '@/lib/utils'
import HapticSwitch from './HapticSwitch.vue'

/**
 * Trail's flame, standing. It grows over the first week, freezes to ice with a freeze, and is grey without a streak.
 * The large one throws embers, and gets angry when someone holds it.
 */
const props = defineProps<{ count: number; frozen?: boolean; large?: boolean; class?: string }>()

const ice = ['#3d7ea6', '#68b0d6', '#a6daf1', '#f0fbff']
const red = ['#8f0d2c', '#e3122f', '#ff6a2b', '#fff6e0']
const blue = ['#3a1fd0', '#2f7bff', '#9fe0ff', '#ffffff']
/** A moment in which the flame looks good when it doesn't move. */
const POSE = 1.35
const EMBERS = 7
const VIEW = { x: -0.55, y: -1.12, width: 1.1, height: 1.5 }

const root = useTemplateRef('root')
const burning = computed(() => props.count > 0 && !props.frozen)
const height = computed(() => (burning.value ? 0.76 + Math.min(props.count, 7) * 0.035 : 0.9))

const paths = shallowRef<string[]>([])
const sparks = shallowRef<{ x: number; y: number; r: number }[]>([])
let tips: Point[] = []
const size: Spring = { value: 0, velocity: 0 }
// Flames next to each other must not dance in step.
let time = Math.random() * 20
let stop: (() => void) | null = null

const temper = createTemper()
const rage = shallowRef(0)
const fury = shallowRef(0)
const shiver = shallowRef('')
const mood = (calm: string, angry: string, furious: string) =>
  `color-mix(in oklab, ${furious} ${Math.round(fury.value * 100)}%, color-mix(in oklab, ${angry} ${Math.round(rage.value * 100)}%, ${calm}))`
const colors = computed(() => (props.frozen ? ice : sheets.map(({ color }, i) => mood(color, red[i]!, blue[i]!))))

/** Embers rise one after the other, drift to the side and burn out. */
const emberAt = (i: number) => {
  const life = time * (0.42 + (i % 3) * 0.09) + i / EMBERS
  const t = life % 1
  const seed = Math.sin(Math.floor(life) * 12.9 + i * 78.2)
  return { x: seed * 0.3 + Math.sin(t * 5 + i) * 0.1, y: -0.35 - t * 1.25, r: 0.034 * Math.sin(Math.PI * t) }
}

const hot = (blazing = fury.value > 0.5) =>
  blazing ? ['#ffffff', '#9fe0ff', '#2f7bff', '#3a1fd0'] : ['#fff0b8', '#ff6a2b', '#e3122f', '#8f0d2c']

function spit(count: number, speed: number, blazing?: boolean) {
  burst(
    root.value,
    { x: 0.5, y: 0.55 },
    {
      shape: 'spark',
      colors: hot(blazing),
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

/** Where a point of the drawing is in the box, for `burst`. */
const part = ({ x, y }: Point) => ({ x: (x - VIEW.x) / VIEW.width, y: (y - VIEW.y) / VIEW.height })

/** A bit of flame tears off at the end of a tongue. */
function tear(tip: Point) {
  burst(root.value, part(tip), {
    shape: 'drop',
    colors: hot().slice(1),
    cools: true,
    count: 1,
    size: [5, 10],
    life: [220, 480],
    speed: [60, 190],
    angle: Math.atan2(tip.y + 0.3, tip.x),
    spread: 0.7,
    gravity: -420,
    drag: 0.5,
  })
}

function smoke(count: number) {
  burst(root.value, part(tips[0]!), {
    shape: 'drop',
    colors: ['#55565c', '#3a3b41'],
    count,
    size: [7, 20],
    life: [500, 1200],
    speed: [10, 90],
    angle: -Math.PI / 2,
    spread: 2.4,
    gravity: -130,
    drag: 0.6,
  })
}

let nextTear = 0

/** Plays what the temper does and returns how big the flame wants to be. */
function actUp(dt: number) {
  const { swell, strain, outbursts } = temper.step(dt)
  rage.value = temper.rage
  fury.value = temper.fury
  const angry = rage.value > 0.5
  for (const outburst of outbursts) {
    if (outburst === 'growl') {
      if (fury.value > 0.5) feedback.blaze()
      else feedback.growl(angry ? 0.6 + strain * 0.4 : strain * 0.7)
      if (angry) spit(fury.value > 0.5 ? 3 : 4, 400)
    } else if (outburst === 'flare') {
      size.velocity += 4.2
      feedback.growl(0.15)
      smoke(4)
    } else {
      feedback.erupt()
      size.velocity += 5
      if (outburst === 'blaze') spit(70, 820, true)
      else spit(46, 620)
    }
  }
  nextTear -= dt
  if (angry && nextTear <= 0 && tips.length) {
    tear(tips[Math.floor(Math.random() * tips.length)]!)
    nextTear = 0.05 + Math.random() * 0.07
  }
  const shake = (strain ** 2 * 0.5 + rage.value * 0.4) * 0.045
  const jolt = () => ((Math.random() - 0.5) * shake).toFixed(3)
  shiver.value = shake > 0.001 ? `translate(${jolt()} ${jolt()})` : ''
  return swell
}

function frame(dt: number) {
  const swell = props.large ? actUp(dt) : 1
  time += dt * (1 + rage.value * 0.7 + fury.value * 0.7)
  pull(size, height.value * swell, dt, 130, 11)
  const flame = standing(Math.max(0.02, size.value), time, rage.value, fury.value)
  paths.value = flame.paths
  tips = flame.tips
  if (props.large) sparks.value = Array.from({ length: EMBERS }, (_, i) => emberAt(i))
  return true
}

function hold(e: PointerEvent) {
  if (stop && e.isPrimary && !e.button) temper.hold()
}
function release() {
  if (!temper.release()) return
  feedback.huff()
  smoke(fury.value > 0.5 ? 34 : 20)
}
useEventListener(window, ['pointerup', 'pointercancel', 'blur'], release)

function pause() {
  stop?.()
  stop = null
  temper.calm()
  rage.value = fury.value = 0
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
    paths.value = standing(height.value, POSE).paths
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
      class="pointer-events-none absolute -inset-full rounded-full bg-radial from-current/55 to-70%"
      :style="{ opacity: rage, color: mood(red[1]!, red[1]!, blue[1]!) }"
    />
    <svg :viewBox="`${VIEW.x} ${VIEW.y} ${VIEW.width} ${VIEW.height}`" class="pointer-events-none relative size-full overflow-visible">
      <g v-if="count > 0" :transform="shiver">
        <path v-for="(d, i) in paths" :key="i" :d="d" :style="{ fill: colors[i] }" />
        <circle
          v-for="(spark, i) in sparks"
          :key="`s${i}`"
          :cx="spark.x"
          :cy="spark.y"
          :r="spark.r"
          :style="{ fill: mood('#ffbe3d', '#ff3b30', '#9fe0ff') }"
        />
      </g>
      <path v-else :d="paths[0]" class="fill-fg/15" />
    </svg>
    <HapticSwitch v-if="large && burning" />
  </span>
</template>
