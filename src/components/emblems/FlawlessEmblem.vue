<script setup lang="ts">
import { closed } from '@/lib/curve'
import EmblemFrame from './EmblemFrame.vue'

/** A seal that is stamped on, gets its check and catches the light. */
const around = (count: number, radius: (i: number) => number) =>
  Array.from({ length: count }, (_, i) => {
    const angle = (i / count) * Math.PI * 2
    return { x: 50 + Math.cos(angle) * radius(i), y: 50 + Math.sin(angle) * radius(i) }
  })
const seal = closed(around(72, (i) => 40 + Math.cos((i / 72) * Math.PI * 20) * 3.4))
const rays = Array.from({ length: 12 }, (_, i) => i * 30)
const star = 'M0-10C1-2 2-1 10 0C2 1 1 2 0 10C-1 2-2 1-10 0C-2-1-1-2 0-10Z'
const stars = [
  { x: -8, y: 14, size: 0.9 },
  { x: 112, y: 30, size: 1.25 },
  { x: -4, y: 84, size: 0.7 },
  { x: 102, y: 92, size: 0.6 },
  { x: 92, y: 0, size: 0.55 },
]
</script>

<template>
  <EmblemFrame :impact="420" :force="1.6">
    <radialGradient id="emblem-ray" gradientUnits="userSpaceOnUse" cx="50" cy="50" r="88">
      <stop offset="0.4" stop-color="var(--a)" stop-opacity="0.5" />
      <stop offset="1" stop-color="var(--a)" stop-opacity="0" />
    </radialGradient>
    <clipPath id="emblem-seal"><path :d="seal" /></clipPath>
    <g class="rays">
      <path v-for="ray in rays" :key="ray" d="M50 50L43-38H57Z" fill="url(#emblem-ray)" :transform="`rotate(${ray} 50 50)`" />
    </g>
    <g
      v-for="(s, i) in stars"
      :key="i"
      class="fly"
      :style="{ '--x': `${50 - s.x}px`, '--y': `${50 - s.y}px`, animationDelay: `${430 + i * 50}ms` }"
    >
      <g :transform="`translate(${s.x} ${s.y}) scale(${s.size})`">
        <path :d="star" class="twinkle" fill="var(--b)" :style="{ animationDelay: `${1100 + i * 430}ms` }" />
      </g>
    </g>
    <g class="stamp">
      <path :d="seal" fill="url(#emblem)" />
      <circle cx="50" cy="50" r="31" fill="none" stroke="#fff" stroke-opacity="0.35" stroke-width="1.5" />
      <path
        class="check"
        d="M35 51.5L45.5 62L66 40"
        pathLength="1"
        fill="none"
        stroke="var(--color-ink)"
        stroke-width="8.5"
        stroke-linecap="round"
        stroke-linejoin="round"
      />
      <g clip-path="url(#emblem-seal)"><path class="shine" d="M-40 0H-18L-38 100H-60Z" fill="#fff" fill-opacity="0.55" /></g>
    </g>
  </EmblemFrame>
</template>

<style scoped>
.stamp,
.rays {
  transform-origin: 50px 50px;
}
.stamp {
  animation: stamp 640ms 160ms both;
}
.rays {
  animation:
    open 700ms 420ms cubic-bezier(0.2, 0.9, 0.3, 1.2) both,
    turn 40s linear infinite;
}
.check {
  stroke-dasharray: 1 2;
  animation: write 320ms 620ms cubic-bezier(0.5, 0, 0.2, 1) both;
}
.shine {
  animation: shine 750ms 1000ms cubic-bezier(0.4, 0, 0.3, 1) both;
}
.fly {
  animation: fly 620ms cubic-bezier(0.15, 0.9, 0.3, 1.15) both;
}
.twinkle {
  animation: dim 2.4s ease-in-out infinite;
}
@keyframes stamp {
  0% {
    transform: scale(2.4) rotate(-50deg);
    opacity: 0;
    animation-timing-function: cubic-bezier(0.6, 0, 0.9, 0.5);
  }
  40% {
    transform: scale(0.84) rotate(6deg);
    opacity: 1;
  }
  65% {
    transform: scale(1.08) rotate(-2deg);
  }
  100% {
    transform: none;
  }
}
@keyframes open {
  from {
    scale: 0.3;
    opacity: 0;
  }
}
@keyframes turn {
  to {
    rotate: 360deg;
  }
}
@keyframes write {
  from {
    stroke-dashoffset: 1.1;
    opacity: 0;
  }
  10% {
    opacity: 1;
  }
}
@keyframes shine {
  to {
    transform: translateX(190px);
  }
}
@keyframes fly {
  from {
    transform: translate(var(--x), var(--y));
    opacity: 0;
  }
}
@keyframes dim {
  50% {
    scale: 0.55;
    opacity: 0.35;
  }
}
</style>
