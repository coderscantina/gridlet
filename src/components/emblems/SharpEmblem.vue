<script setup lang="ts">
import EmblemFrame from './EmblemFrame.vue'

/** One cut, so clean that the block only notices a moment later. */
const halves = [
  { side: 'upper', clip: 'M-20-20H120V17.3L-20 84.3Z' },
  { side: 'lower', clip: 'M120 120H-20V83.5L120 16.5Z' },
]
</script>

<template>
  <EmblemFrame :impact="620">
    <clipPath v-for="half in halves" :id="`emblem-${half.side}`" :key="half.side"><path :d="half.clip" /></clipPath>
    <g class="block">
      <g v-for="half in halves" :key="half.side" :class="half.side">
        <g :clip-path="`url(#emblem-${half.side})`">
          <rect x="16" y="16" width="68" height="68" rx="17" fill="url(#emblem)" />
          <rect x="19" y="19" width="62" height="62" rx="14" fill="none" stroke="#fff" stroke-opacity="0.35" stroke-width="2.5" />
        </g>
      </g>
    </g>
    <g transform="rotate(-25.6 50 50)"><path class="blade" d="M-22 50Q50 45.5 122 50Q50 54.5-22 50Z" fill="#fff" /></g>
  </EmblemFrame>
</template>

<style scoped>
.block {
  transform-origin: 50px 50px;
  animation: block 360ms 120ms cubic-bezier(0.34, 1.56, 0.64, 1) both;
}
.blade {
  opacity: 0;
  animation: blade 420ms 470ms;
}
.upper {
  --apart: translate(-7.5px, -1.5px) rotate(-3deg);
  --far: translate(-13px, -5px) rotate(-7deg);
}
.lower {
  --apart: translate(7.5px, 1.5px) rotate(-3deg);
  --far: translate(13px, 5px) rotate(-7deg);
}
.upper,
.lower {
  transform: var(--apart);
  transform-origin: 50px 50px;
  animation: part 620ms 640ms both;
}
@keyframes block {
  from {
    transform: scale(0.4);
    opacity: 0;
  }
}
@keyframes blade {
  0% {
    transform: translateX(-150px) scaleX(0.6);
    opacity: 1;
    animation-timing-function: cubic-bezier(0.6, 0, 0.3, 1);
  }
  45% {
    transform: none;
    opacity: 1;
  }
  100% {
    transform: translateX(60px) scale(0.5, 0);
    opacity: 0;
  }
}
@keyframes part {
  0% {
    transform: none;
    animation-timing-function: cubic-bezier(0.1, 0.8, 0.3, 1);
  }
  45% {
    transform: var(--far);
    animation-timing-function: ease-in-out;
  }
  100% {
    transform: var(--apart);
  }
}
</style>
