<script setup lang="ts">
import { onBeforeUnmount, shallowRef, watch } from 'vue'
import { animate, prefersCalm, pull, type Spring } from '@/lib/motion'
import { corners, joints, neckPath, patchAt } from './melt'
import { EMPTY } from './rules'

/** What runs between the tiles: equal neighbours melt together, and tear when they no longer match. */
const props = defineProps<{
  kinds: readonly number[]
  /** Colours by kind. */
  skies: Record<number, string>
}>()
const emit = defineEmits<{
  /** This many pairs have just started to melt. */
  melt: [pairs: number]
}>()

const melts = ({ a, b }: { a: number; b: number }) => props.kinds[a] !== EMPTY && props.kinds[a] === props.kinds[b]
const necks: Spring[] = joints.map((joint) => ({ value: melts(joint) ? 1 : 0, velocity: 0 }))
/** A neck that tears keeps its colour. */
const tints = joints.map(({ a }) => props.kinds[a]!)

const draw = () => ({
  necks: necks.map(({ value }, i) => {
    const d = neckPath(joints[i]!, value)
    // Without goo there is no colour either, or it would fade in from the last one.
    return { d, fill: d ? props.skies[tints[i]!] : 'none' }
  }),
  patches: corners.flatMap(({ x, y, joints: around }) => {
    const half = around.every((i) => melts(joints[i]!)) ? patchAt(Math.min(...around.map((i) => necks[i]!.value))) : 0
    return half ? [{ x: x - half, y: y - half, size: half * 2, fill: props.skies[tints[around[0]!]!] }] : []
  }),
})
const view = shallowRef(draw())

let stop: (() => void) | null = null
onBeforeUnmount(() => stop?.())

function frame(dt: number) {
  let moving = false
  joints.forEach((joint, i) => (moving = pull(necks[i]!, melts(joint) ? 1 : 0, dt, 340, 15) || moving))
  view.value = draw()
  if (!moving) stop = null
  return moving
}

watch(
  () => props.kinds,
  (kinds) => {
    const together = joints.map(melts)
    const pairs = together.filter((now, i) => now && !necks[i]!.value).length
    joints.forEach(({ a }, i) => {
      if (together[i]) tints[i] = kinds[a]!
    })
    if (pairs) emit('melt', pairs)
    if (!prefersCalm()) {
      stop ??= animate(frame)
      return
    }
    together.forEach((now, i) => (necks[i] = { value: now ? 1 : 0, velocity: 0 }))
    view.value = draw()
  },
)
</script>

<template>
  <g>
    <path v-for="(neck, i) in view.necks" :key="i" :d="neck.d" :fill="neck.fill" />
    <rect
      v-for="patch in view.patches"
      :key="`${patch.x + patch.size / 2}-${patch.y + patch.size / 2}`"
      :x="patch.x"
      :y="patch.y"
      :width="patch.size"
      :height="patch.size"
      :fill="patch.fill"
    />
  </g>
</template>
