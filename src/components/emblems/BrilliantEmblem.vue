<script setup lang="ts">
import EmblemFrame from './EmblemFrame.vue'

/** A cut stone that spins down, and whose facets light up one after the other. */
const facets = [
  { d: 'M14 40L30 18L38 40Z', light: 0.28 },
  { d: 'M30 18H50L38 40Z', light: 0.5 },
  { d: 'M50 18L62 40H38Z', light: 0.16 },
  { d: 'M50 18H70L62 40Z', light: 0.38 },
  { d: 'M70 18L86 40H62Z', light: 0.08 },
  { d: 'M14 40H38L50 86Z', light: 0.12 },
  { d: 'M38 40H62L50 86Z', light: 0.32 },
  { d: 'M62 40H86L50 86Z', light: 0 },
]
const beams = [-62, -34, 0, 34, 62]
</script>

<template>
  <EmblemFrame :impact="640">
    <path
      v-for="(beam, i) in beams"
      :key="beam"
      class="beam"
      d="M50 8V-12"
      pathLength="1"
      stroke="var(--a)"
      stroke-width="4"
      stroke-linecap="round"
      :transform="`rotate(${beam} 50 52)`"
      :style="{ animationDelay: `${660 + i * 45}ms` }"
    />
    <g class="drop">
      <g class="spin">
        <path d="M30 18H70L86 40L50 86L14 40Z" fill="url(#emblem)" stroke="url(#emblem)" stroke-width="5" stroke-linejoin="round" />
        <path v-for="(facet, i) in facets" :key="i" :d="facet.d" fill="#fff" :fill-opacity="facet.light" />
        <path
          v-for="(facet, i) in facets"
          :key="`f${i}`"
          class="flash"
          :d="facet.d"
          fill="#fff"
          :style="{ animationDelay: `${680 + i * 70}ms` }"
        />
      </g>
    </g>
  </EmblemFrame>
</template>

<style scoped>
.drop {
  transform-origin: 50px 86px;
  animation: drop 760ms 140ms both;
}
.spin {
  transform-origin: 50px 50px;
  animation: spin 520ms 140ms cubic-bezier(0.2, 0.5, 0.5, 1) both;
}
.flash {
  animation: flash 420ms ease-out both;
}
.beam {
  stroke-dasharray: 1 2;
  animation: beam 420ms cubic-bezier(0.2, 0.8, 0.3, 1) both;
}
@keyframes drop {
  0% {
    transform: translateY(-70px) scale(0.5);
    opacity: 0;
    animation-timing-function: cubic-bezier(0.5, 0, 0.9, 0.6);
  }
  30% {
    opacity: 1;
  }
  62% {
    transform: translateY(0) scale(1.1, 0.88);
  }
  80% {
    transform: translateY(-5px) scale(0.97, 1.04);
  }
  100% {
    transform: none;
  }
}
@keyframes spin {
  0% {
    transform: scaleX(-1);
  }
  25% {
    transform: scaleX(1);
  }
  50% {
    transform: scaleX(-1);
  }
  100% {
    transform: scaleX(1);
  }
}
@keyframes flash {
  0%,
  100% {
    opacity: 0;
  }
  25% {
    opacity: 0.9;
  }
}
@keyframes beam {
  from {
    stroke-dashoffset: 1.1;
    opacity: 0;
  }
}
</style>
