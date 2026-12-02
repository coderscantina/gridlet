<script setup lang="ts">
import { onBeforeUnmount, shallowRef, watch } from 'vue'
import { jellyPath, sides, type Bulge, type Jelly, type Side } from '@/lib/jelly'
import { animate, prefersCalm, pull, type Spring } from '@/lib/motion'

/**
 * A box made of jelly, in board cells. Each edge is on a spring of its own and bends the way it moves,
 * so the shape bulges ahead, thins out behind, and wobbles until it rests.
 */
const props = defineProps<{
  /** Where the edges rest. */
  edges: Record<Side, number>
  /** How far each edge is bent out at rest, negative is in. */
  bulge?: Bulge
  /** How far an edge bends at most while it moves, in cells. Small boxes need less. */
  give?: number
  /** What it looked like before it was put here. Defaults to lying still. */
  from?: Jelly
  /** Every new one shakes the box: `at` is where it comes from, its force drops with the distance. */
  shock?: { at: { x: number; y: number }; force: number } | null
  fill: string
  stroke?: string
  dashed?: boolean
  glow?: string
  gloss?: boolean
}>()

const still = (): Jelly => ({
  edges: Object.fromEntries(sides.map((side) => [side, { value: props.edges[side], velocity: 0 }])) as Record<Side, Spring>,
  bends: Object.fromEntries(sides.map((side) => [side, { value: 0, velocity: 0 }])) as Record<Side, Spring>,
})

const jelly = props.from && !prefersCalm() ? structuredClone(props.from) : still()
const d = shallowRef(jellyPath(jelly))
const middleOf = ({ edges }: Jelly) => ({ x: (edges.left.value + edges.right.value) / 2, y: (edges.top.value + edges.bottom.value) / 2 })
/** For what lies on the box and moves with it. */
const middle = shallowRef(middleOf(jelly))
let stop: (() => void) | null = null
let timer = 0

/** Away from the middle of the box. */
const outward: Record<Side, number> = { top: -1, right: 1, bottom: 1, left: -1 }

function frame(dt: number) {
  let moving = false
  for (const side of sides) moving = pull(jelly.edges[side], props.edges[side], dt, 620, 27) || moving
  const { top, right, bottom, left } = jelly.edges
  const speed = (side: Side) => jelly.edges[side].velocity * outward[side]
  // Growing one way draws the jelly in from the other.
  const wide = speed('left') + speed('right')
  const tall = speed('top') + speed('bottom')
  const height = bottom.value - top.value
  const width = right.value - left.value
  for (const side of sides) {
    const upright = side === 'left' || side === 'right'
    const bend = speed(side) * 0.02 - (upright ? tall : wide) * 0.008
    const most = (props.give ?? 0.15) * Math.min(1, upright ? height : width)
    moving = pull(jelly.bends[side], (props.bulge?.[side] ?? 0) + Math.max(-most, Math.min(most, bend)), dt, 780, 15) || moving
  }
  d.value = jellyPath(jelly)
  middle.value = middleOf(jelly)
  if (!moving) stop = null
  return moving
}

function wake() {
  if (!prefersCalm()) stop ??= animate(frame)
  else {
    Object.assign(jelly, still())
    d.value = jellyPath(jelly)
    middle.value = middleOf(jelly)
  }
}

watch(() => [props.edges, props.bulge], wake, { deep: true })
watch(
  () => props.shock,
  (shock) => {
    if (!shock) return
    const { top, right, bottom, left } = props.edges
    const distance = Math.hypot((left + right) / 2 - shock.at.x, (top + bottom) / 2 - shock.at.y)
    clearTimeout(timer)
    timer = window.setTimeout(() => {
      const force = shock.force / (1 + distance * 0.45)
      for (const side of sides) jelly.bends[side].velocity += force * (side === 'top' || side === 'bottom' ? 1 : -0.8)
      wake()
    }, distance * 45)
  },
)
if (props.from) wake()
onBeforeUnmount(() => {
  clearTimeout(timer)
  stop?.()
})

defineExpose({ jelly })
</script>

<template>
  <g>
    <path v-if="glow" :d="d" fill="none" :stroke="glow" stroke-opacity="0.28" stroke-width="0.2" stroke-linejoin="round" />
    <path :d="d" :fill="fill" :stroke="stroke" :stroke-width="stroke && 0.045" :stroke-dasharray="dashed ? '0.13 0.09' : undefined" />
    <path v-if="gloss" :d="d" fill="url(#jelly-gloss)" stroke="url(#jelly-rim)" stroke-width="0.03" />
    <slot v-bind="middle" />
  </g>
</template>
