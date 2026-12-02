<script setup lang="ts">
import { computed, onBeforeUnmount, shallowRef, watch } from 'vue'
import type { Point } from '@/lib/curve'
import { animate, prefersCalm, pull, type Spring } from '@/lib/motion'
import { lengthOf, ribbonPath } from './ribbon'

/**
 * A soft ribbon over the letters of a word. It grows and shrinks along its way instead of jumping from letter
 * to letter, and swells around each one it takes in.
 */
const props = defineProps<{
  /** The middles of its letters, in cells. */
  letters: Point[]
  /** Where the finger pulls its end, or how far it has pushed it back from the last letter. */
  finger?: { to: Point | null; back: number }
  /** What it looked like before, for a trace that becomes a word. */
  from?: RibbonShape
  fill: string
  /** The colour it had before. The new one runs through it from its first letter. */
  was?: string
  /** It is leaving: pulled out from its end, or snapped back like a rubber band after a miss. */
  leaving?: 'out' | 'snap'
  /** Every new one sends a swell through it. Its force drops with the distance to `at`, without one it runs along the ribbon. */
  pulse?: { at?: Point; force: number } | null
}>()
const emit = defineEmits<{ gone: [] }>()

export interface RibbonShape {
  reach: number
  tip?: Point | null
  beads: Spring[]
}

/** Seconds a miss shivers before it snaps back. */
const SHIVER = 0.26

const calm = prefersCalm()
/** Stays on its old way while it is drawn back from there. */
let line: Point[] = props.letters
let reach = props.from?.reach ?? (calm ? props.letters.length - 1 : 0)
const beads: Spring[] = props.letters.map((_, i) => props.from?.beads[i] ?? { value: calm ? 1 : 0, velocity: 0 })
let tip: Point | null = props.from?.tip ?? null
/** How far the new colour has come, in cells. */
let flood = props.was && !calm ? -0.4 : Infinity
let time = 0
let wait: { bead: number; at: number; force: number }[] = []

const target = computed(() => (props.leaving ? 0 : props.letters.length - 1 + (props.finger?.back ?? 0)))

function shape(): Point[] {
  return tip && line === props.letters ? [...line, tip] : line
}
const full = (shiver = 0) =>
  ribbonPath(
    shape(),
    reach,
    beads.map((b) => b.value),
    shiver,
    time,
  )
const d = shallowRef(full())
const flooded = shallowRef<string | null>(null)

function frame(dt: number) {
  time += dt
  let moving = !!wait.length
  const snapping = props.leaving === 'snap'
  const shivering = snapping && time < SHIVER

  const want = props.finger?.to
  if (want && !props.leaving) {
    const end = props.letters.at(-1)!
    const now = tip ?? end
    const k = 1 - Math.exp(-dt * 38)
    tip = { x: now.x + (want.x - now.x) * k, y: now.y + (want.y - now.y) * k }
    moving ||= Math.hypot(want.x - tip.x, want.y - tip.y) > 0.002
  } else if (reach <= props.letters.length - 1 + 0.001) tip = null

  // Back on its old way until it is short enough for the new one.
  if (line !== props.letters && reach <= props.letters.length - 1 + 0.001) line = props.letters
  if (!shivering) {
    const goal =
      line === props.letters
        ? target.value + (want && tip ? lengthOf([props.letters.at(-1)!, tip]) : 0)
        : Math.min(target.value, props.letters.length - 1)
    if (props.leaving) reach -= dt * (snapping ? 26 + line.length * 5 : 12 + line.length * 3)
    else reach += (goal - reach) * (1 - Math.exp(-dt * 34))
    if (Math.abs(goal - reach) < 0.003) reach = goal
    else moving = true
    if (props.leaving && reach <= -0.2) {
      stop = null
      emit('gone')
      return false
    }
  } else moving = true

  wait = wait.filter(({ bead, at, force }) => {
    if (time < at) return true
    if (beads[bead]) beads[bead].velocity += force
    return false
  })
  props.letters.forEach((_, i) => (beads[i] ??= { value: 0, velocity: 0 }))
  beads.forEach((bead, i) => {
    moving = pull(bead, reach > i - 0.45 ? 1 : 0, dt, 460, 13) || moving
  })
  if (flood !== Infinity) {
    flood += dt * (10 + line.length * 2.5)
    if (flood >= reach) flood = Infinity
    moving = true
  }
  d.value = full(shivering ? 0.07 * (1 - time / SHIVER) : 0)
  flooded.value =
    flood === Infinity
      ? null
      : ribbonPath(
          shape(),
          Math.max(0, flood),
          beads.map((b) => b.value),
        )
  if (!moving) stop = null
  return moving
}

let stop: (() => void) | null = null
function wake() {
  if (!calm) {
    stop ??= animate(frame)
    return
  }
  line = props.letters
  tip = props.finger?.to ?? null
  reach = target.value + (tip ? lengthOf([line.at(-1)!, tip]) : 0)
  line.forEach((_, i) => (beads[i] = { value: 1, velocity: 0 }))
  d.value = full()
  if (props.leaving) emit('gone')
}

watch(
  () => props.letters,
  (now) => {
    // Longer, or on another way: go there. Shorter: draw back first.
    if (now.length >= line.length) line = now
    wake()
  },
)
watch(() => [props.finger, props.leaving], wake)
watch(
  () => props.pulse,
  (pulse) => {
    if (!pulse || calm) return
    props.letters.forEach((letter, i) => {
      const far = pulse.at ? Math.hypot(letter.x - pulse.at.x, letter.y - pulse.at.y) : 0
      wait.push({ bead: i, at: time + (pulse.at ? far * 0.045 : i * 0.05), force: pulse.force / (1 + far * 0.4) })
    })
    wake()
  },
)
wake()
onBeforeUnmount(() => stop?.())

defineExpose({ shape: (): RibbonShape => ({ reach, tip, beads: beads.map((b) => ({ ...b })) }) })
</script>

<template>
  <g>
    <path :d="d" fill="#000" fill-opacity="0.25" transform="translate(0 0.05)" />
    <path :d="d" :fill="flooded === null ? fill : was" :class="!was && 'transition-[fill] duration-150'" />
    <path v-if="flooded !== null" :d="flooded" :fill="fill" />
    <path :d="d" fill="none" stroke="#fff" stroke-opacity="0.28" stroke-width="0.025" />
  </g>
</template>
