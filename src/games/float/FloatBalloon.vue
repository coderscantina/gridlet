<script setup lang="ts">
import { colorOf, sizeOf } from './balloon'

/** A balloon around 0/0, one cell wide, with its digit on it. */
defineProps<{
  digit: number
  /** How full it is, 0 to 1. Without air only the digit is left, in the colour of the skin. */
  air?: number
  /** Let go, with its string hanging down. */
  loose?: boolean
}>()
</script>

<template>
  <g class="transition-[fill] duration-200" :fill="colorOf(digit)">
    <path
      v-if="loose"
      d="M0 .44C.13 .58-.12 .72 .03 .98"
      fill="none"
      stroke="var(--color-fg)"
      stroke-opacity="0.6"
      stroke-width="0.022"
      stroke-linecap="round"
    />
    <g
      class="transition-[scale] duration-400 ease-[cubic-bezier(0.34,2.1,0.5,1)]"
      :style="{ scale: air === 0 ? 0 : sizeOf(digit) * (0.62 + 0.38 * (air ?? 1)) }"
    >
      <path d="M0 .36 .06 .46Q0 .435-.06 .46Z" />
      <path d="M0 .4C-.2 .38-.43 .18-.43-.06-.43-.29-.24-.46 0-.46S.43-.29 .43-.06C.43 .18 .2 .38 0 .4Z" />
      <path
        d="M0 .4C.2 .38 .43 .18 .43-.06 .43-.16 .4-.24 .34-.31 .39-.04 .2 .25-.13 .37-.08 .39-.04 .4 0 .4Z"
        fill="var(--color-ink)"
        fill-opacity="0.16"
      />
      <ellipse cx="-0.2" cy="-0.28" rx="0.1" ry="0.055" transform="rotate(-42 -0.2 -0.28)" fill="#fff" fill-opacity="0.75" />
    </g>
    <text
      y="0.115"
      text-anchor="middle"
      font-size="0.46"
      font-weight="800"
      class="font-display transition-[fill] duration-200"
      :fill="air === 0 ? colorOf(digit) : 'var(--color-ink)'"
    >
      {{ digit }}
    </text>
  </g>
</template>
