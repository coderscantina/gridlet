<script setup lang="ts">
import { computed, useId } from 'vue'
import { games } from '@/core/registry'
import { outline } from '@/lib/outline'
import { sealOf } from '@/lib/seal'

/** The day's own picture. It fills from the middle with every daily that is solved. */
const props = defineProps<{ day: string; level: number; flawless?: boolean; animated?: boolean }>()
const id = useId()
const seal = computed(() =>
  sealOf(
    props.day,
    games.map((game) => game.accent),
  ),
)
const filled = computed(() => Math.floor(props.level * seal.value.pairs.length))
const shape = (pairs: (typeof seal.value)['pairs']) =>
  outline(
    pairs.flatMap((pair) => pair.cells),
    0.04,
    0.24,
  )
const whole = computed(() => [0, 1].map((tone) => shape(seal.value.pairs.filter((pair) => pair.tone === tone))))
const steps = computed(() => seal.value.pairs.slice(0, filled.value).map((pair) => ({ tone: pair.tone, d: shape([pair]) })))
</script>

<template>
  <svg
    viewBox="-0.2 -0.2 5.4 5.4"
    class="block overflow-visible"
    :style="{ '--a': seal.colors[0], '--b': seal.colors[1] }"
    aria-hidden="true"
  >
    <defs>
      <linearGradient :id="id" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="5" y2="5">
        <stop stop-color="var(--a)" />
        <stop offset="1" stop-color="var(--b)" />
      </linearGradient>
    </defs>
    <path v-for="(d, tone) in whole" :key="`w${tone}`" :d="d" fill="var(--color-raised)" />
    <g v-if="level < 1 || animated">
      <path
        v-for="(step, i) in steps"
        :key="i"
        :d="step.d"
        :fill="step.tone ? 'var(--b)' : `url(#${id})`"
        data-anim
        :class="animated && 'animate-pop'"
        :style="{ animationDelay: `${300 + i * 90}ms` }"
      />
    </g>
    <path
      v-for="(d, tone) in level < 1 ? [] : whole"
      :key="`f${tone}`"
      :d="d"
      :fill="tone ? 'var(--b)' : `url(#${id})`"
      :class="animated && 'animate-rise [animation-delay:1400ms]'"
    />
    <path
      v-if="flawless"
      d="M4.75-.35C4.83.12 4.9.2 5.4.3C4.9.4 4.83.48 4.75.95C4.67.48 4.6.4 4.1.3C4.6.2 4.67.12 4.75-.35Z"
      fill="var(--color-fg)"
      stroke="var(--color-ink)"
      stroke-width="0.1"
      paint-order="stroke"
      data-anim
      :class="animated && 'animate-pop [animation-delay:1700ms]'"
    />
  </svg>
</template>
