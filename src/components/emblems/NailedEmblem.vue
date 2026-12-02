<script setup lang="ts">
import EmblemFrame from './EmblemFrame.vue'

/** Two blows of a hammer, and the nail is in. */
</script>

<template>
  <EmblemFrame :impact="850" :at="{ x: 36, y: 66 }">
    <g class="nail">
      <path d="M33 44H39V62L36 70L33 62Z" fill="var(--color-fg)" fill-opacity="0.75" />
      <rect x="26" y="39" width="20" height="6" rx="3" fill="var(--color-fg)" />
    </g>
    <g class="wood">
      <rect x="6" y="67" width="88" height="27" rx="8" fill="url(#emblem)" />
      <path
        d="M16 77H30M44 77H82M20 86H62M72 86H80"
        stroke="var(--color-ink)"
        stroke-opacity="0.25"
        stroke-width="2.5"
        stroke-linecap="round"
      />
    </g>
    <g class="hammer">
      <rect x="40" y="43" width="58" height="9" rx="4.5" fill="url(#emblem)" />
      <path d="M26 30Q26 26 30 26H42Q46 26 46 30V57Q46 61 42 61H30Q26 61 26 57Z" fill="var(--color-fg)" />
      <path d="M26 53H46V57Q46 61 42 61H30Q26 61 26 57Z" fill="var(--color-ink)" fill-opacity="0.25" />
    </g>
  </EmblemFrame>
</template>

<style scoped>
.hammer {
  transform-origin: 96px 48px;
  animation: hammer 1150ms 120ms both;
}
.nail {
  animation: nail 1150ms 120ms both;
}
.wood {
  transform-origin: 50px 94px;
  animation: wood 1150ms 120ms both;
}
/* The blows land at 32% and 63%. */
@keyframes hammer {
  0% {
    transform: translateY(-16px) rotate(20deg);
    opacity: 0;
  }
  18% {
    transform: translateY(-16px) rotate(52deg);
    opacity: 1;
    animation-timing-function: cubic-bezier(0.7, 0, 1, 0.6);
  }
  32% {
    transform: translateY(-11px) rotate(0deg);
    animation-timing-function: cubic-bezier(0.1, 0.7, 0.4, 1);
  }
  49% {
    transform: translateY(-11px) rotate(66deg);
    animation-timing-function: cubic-bezier(0.7, 0, 1, 0.6);
  }
  63% {
    transform: translateY(0) rotate(0deg);
    animation-timing-function: cubic-bezier(0.1, 0.7, 0.4, 1);
  }
  78% {
    transform: translateY(0) rotate(13deg);
  }
  90% {
    transform: translateY(0) rotate(0deg);
  }
  95% {
    transform: translateY(0) rotate(3deg);
  }
  100% {
    transform: none;
  }
}
@keyframes nail {
  0%,
  31.9% {
    transform: translateY(0);
  }
  32%,
  62.9% {
    transform: translateY(11px);
  }
  63%,
  100% {
    transform: translateY(22px);
  }
}
@keyframes wood {
  0% {
    transform: translateY(20px);
    opacity: 0;
  }
  14%,
  32% {
    transform: none;
    opacity: 1;
  }
  36% {
    transform: scale(1.03, 0.9);
  }
  44%,
  63% {
    transform: none;
  }
  67% {
    transform: scale(1.07, 0.78);
  }
  78% {
    transform: scale(0.98, 1.06);
  }
  100% {
    transform: none;
  }
}
</style>
