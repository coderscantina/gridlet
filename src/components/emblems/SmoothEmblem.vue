<script setup lang="ts">
import EmblemFrame from './EmblemFrame.vue'

/** A drop that glides along a wave and leaves its ribbon behind. */
const wave = 'M8 36C16.7 36 23.3 70 32 70S47.3 36 56 36S71.3 62 80 62'
</script>

<template>
  <EmblemFrame :impact="980" :at="{ x: 80, y: 62 }" :force="0.7">
    <clipPath id="emblem-drawn"><rect class="drawn" x="-4" y="0" width="78" height="100" /></clipPath>
    <g clip-path="url(#emblem-drawn)" fill="none" stroke-linecap="round">
      <path :d="wave" stroke="url(#emblem)" stroke-width="15" />
      <path :d="wave" stroke="#fff" stroke-opacity="0.3" stroke-width="3" transform="translate(0 -3.5)" />
    </g>
    <g class="along">
      <g class="across">
        <g class="drop">
          <circle cx="80" cy="62" r="16" fill="url(#emblem)" />
          <circle cx="80" cy="62" r="16" fill="#fff" fill-opacity="0.22" />
          <ellipse cx="75" cy="55" rx="5.5" ry="3.5" fill="#fff" fill-opacity="0.75" transform="rotate(-32 75 55)" />
        </g>
      </g>
    </g>
  </EmblemFrame>
</template>

<style scoped>
/* Same time and no easing from left to right, so the ribbon always ends behind the drop. */
.drawn {
  transform-origin: -4px 0;
  animation: drawn 800ms 180ms linear both;
}
.along {
  animation: along 800ms 180ms linear both;
}
.across {
  animation: across 800ms 180ms both;
}
.drop {
  transform-origin: 80px 62px;
  animation: drop 1300ms 180ms both;
}
@keyframes drawn {
  from {
    transform: scaleX(0.077);
  }
}
@keyframes along {
  from {
    transform: translateX(-72px);
  }
}
/* The curves of the wave, as easing. */
@keyframes across {
  0% {
    transform: translateY(-26px);
    animation-timing-function: cubic-bezier(0.363, 0, 0.637, 1);
  }
  33.333% {
    transform: translateY(8px);
    animation-timing-function: cubic-bezier(0.363, 0, 0.637, 1);
  }
  66.667% {
    transform: translateY(-26px);
    animation-timing-function: cubic-bezier(0.363, 0, 0.637, 1);
  }
  100% {
    transform: translateY(0);
  }
}
@keyframes drop {
  0% {
    transform: scale(0.2);
  }
  15%,
  55% {
    transform: scale(1.1, 0.92);
  }
  64% {
    transform: scale(0.8, 1.2);
  }
  75% {
    transform: scale(1.14, 0.9);
  }
  87% {
    transform: scale(0.96, 1.05);
  }
  100% {
    transform: none;
  }
}
</style>
