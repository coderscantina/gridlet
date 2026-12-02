<script setup lang="ts">
import EmblemFrame from './EmblemFrame.vue'

/** The last piece, clicking into its place. */
</script>

<template>
  <EmblemFrame :impact="560">
    <g class="rest">
      <path
        d="M22 20H50V39.5A12 12 0 1 0 50 60.5V80H22Q12 80 12 70V30Q12 20 22 20Z"
        fill="url(#emblem)"
        stroke="var(--color-surface)"
        stroke-width="1.5"
      />
    </g>
    <g class="piece">
      <path
        d="M78 20H50V39.5A12 12 0 1 0 50 60.5V80H78Q88 80 88 70V30Q88 20 78 20Z"
        fill="url(#emblem)"
        stroke="var(--color-surface)"
        stroke-width="1.5"
      />
      <path d="M78 20H50V39.5A12 12 0 1 0 50 60.5V80H78Q88 80 88 70V30Q88 20 78 20Z" fill="#fff" fill-opacity="0.28" />
    </g>
    <path class="seam" d="M50 20V39.5A12 12 0 1 0 50 60.5V80" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" />
  </EmblemFrame>
</template>

<style scoped>
.rest {
  transform-origin: 12px 50px;
  animation: rest 900ms 120ms both;
}
.piece {
  transform-origin: 69px 50px;
  animation: piece 900ms 120ms both;
}
.seam {
  opacity: 0;
  animation: seam 600ms 560ms ease-out;
}
/* The click is at 49%. */
@keyframes rest {
  0% {
    transform: scale(0.6);
    opacity: 0;
  }
  25%,
  49% {
    transform: none;
    opacity: 1;
  }
  60% {
    transform: translateX(-5px) scale(0.93, 1.05);
  }
  78% {
    transform: translateX(1.5px) scale(1.02, 0.99);
  }
  100% {
    transform: none;
  }
}
@keyframes piece {
  0% {
    transform: translate(46px, -44px) rotate(48deg) scale(1.15);
    opacity: 0;
  }
  28% {
    transform: translate(22px, -12px) rotate(10deg) scale(1.1);
    opacity: 1;
  }
  38% {
    transform: translate(22px, 0) rotate(0deg) scale(1.06);
    animation-timing-function: cubic-bezier(0.8, 0, 1, 0.6);
  }
  49% {
    transform: none;
  }
  60% {
    transform: translateX(-5px) scale(0.93, 1.05);
  }
  78% {
    transform: translateX(1.5px) scale(1.02, 0.99);
  }
  100% {
    transform: none;
  }
}
@keyframes seam {
  from {
    opacity: 1;
  }
  to {
    opacity: 0;
  }
}
</style>
