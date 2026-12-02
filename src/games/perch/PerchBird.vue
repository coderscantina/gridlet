<script setup lang="ts">
import { computed, ref, watch } from 'vue'

/**
 * A bird that breathes, blinks and looks around. Whoever moves it sets `data-flying` ("left" or "right"),
 * `data-singing` or `data-scolding` on an element around it. Attributes also reach a bird that Vue has let go of.
 */
const props = defineProps<{
  color: string
  /** Gives every bird its own rhythm. */
  seed: number
  /** Where it looks, in cells from itself. A function, so that a moving finger only updates the birds. */
  gaze: () => { x: number; y: number }
}>()

const way = computed(() => {
  const { x, y } = props.gaze()
  const distance = Math.hypot(x, y)
  return distance < 0.2 ? { x: 0, y: 0 } : { x: x / distance, y: y / distance }
})
const left = ref(props.gaze().x < 0)
// It doesn't turn around for something straight above or below.
watch(way, ({ x }) => {
  if (Math.abs(x) > 0.3) left.value = x < 0
})
const ahead = computed(() => (left.value ? -way.value.x : way.value.x))
const rhythm = computed(() => ({
  '--blink': `${3.1 + ((props.seed * 0.73) % 2.6)}s`,
  '--tilt': `${6.5 + ((props.seed * 1.31) % 5)}s`,
  '--late': `${-((props.seed * 1.97) % 6)}s`,
}))
</script>

<template>
  <svg viewBox="0 0 40 40" fill="none" aria-hidden="true" class="overflow-visible" :style="[{ color }, rhythm]">
    <ellipse class="shadow" cx="20" cy="37" rx="12" ry="2.2" fill="#000" />
    <g class="turn" :style="{ scale: left ? '-1 1' : '1 1' }">
      <g class="legs" stroke="#f0a848" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round">
        <path d="M17 30v6.4M15 36.8h4.6" />
        <path d="M23 30v6.4M21 36.8h4.6" />
      </g>
      <g class="body">
        <path class="tail" d="M1.5 22.5 14 19l1 10C9.5 29.3 4.5 27 1.5 22.5Z" fill="currentColor" />
        <path d="M6 25C9 17 15 12 23 12c7.5 0 12 5 12 11.2C35 29 29 33.2 20.5 33.2 13.5 33.2 8.5 30.2 6 25Z" fill="currentColor" />
        <path d="M20 32.7c7.5.2 13.3-3.3 14.3-8.7-5.3-1-12.8 2.2-14.3 8.7Z" fill="#fff" fill-opacity="0.38" />
      </g>
      <g class="head" :style="{ rotate: `${Math.max(-16, Math.min(20, way.y * 22))}deg` }">
        <g class="tilt">
          <path
            class="crest"
            d="M20.5 8.2C18.5 6.5 17.5 4 18 1.5c2.3.6 4 2 4.8 3.8.3-1.7 1.3-3.2 2.9-4 1 2 1 4.2.1 6.2Z"
            fill="currentColor"
          />
          <path class="jaw" d="M32.4 16.6 37.2 17c-.5 1.9-2.6 3-5.4 2.7Z" fill="#d98a2b" />
          <path class="beak" d="M32.6 11.9c3 .4 5.5 1.9 7 4.3.2.4 0 .8-.5.8l-7 .2Z" fill="#f7b955" />
          <circle cx="25" cy="15.3" r="9" fill="currentColor" />
          <g class="eye">
            <circle cx="27.6" cy="14" r="3.5" fill="#fff" />
            <circle
              class="pupil"
              cx="27.9"
              cy="14"
              r="2.05"
              fill="var(--color-ink)"
              :style="{ translate: `${ahead * 1.15}px ${way.y * 1.15}px` }"
            />
          </g>
          <path class="brow" d="M23.4 8.7 31.6 12.3" stroke="var(--color-ink)" stroke-width="1.9" stroke-linecap="round" />
        </g>
      </g>
      <path class="wing" d="M10.5 21.5c5-4.2 12.5-3.7 15.7.8-3.4 6-11.7 6.6-15.7-.8Z" fill="currentColor" />
      <path class="wing" d="M10.5 21.5c5-4.2 12.5-3.7 15.7.8-3.4 6-11.7 6.6-15.7-.8Z" fill="var(--color-ink)" fill-opacity="0.3" />
    </g>
  </svg>
</template>

<style scoped>
.shadow {
  opacity: 0.28;
  transition: opacity 120ms;
}
.turn {
  transform-origin: 20px 20px;
  transition: scale 190ms cubic-bezier(0.4, 1.5, 0.5, 1);
}
.body {
  transform-origin: 20px 33px;
  animation: breathe 2.9s ease-in-out var(--late) infinite;
}
.head {
  transform-origin: 23px 20px;
  transition: rotate 220ms cubic-bezier(0.3, 1.5, 0.5, 1);
}
.tilt {
  transform-origin: 23px 20px;
  animation: tilt var(--tilt) ease-in-out var(--late) infinite;
}
.eye {
  transform-origin: 27.6px 14px;
  animation: blink var(--blink) linear var(--late) infinite;
}
.pupil {
  transition: translate 140ms ease-out;
}
.crest {
  transform-origin: 22px 8px;
  rotate: -28deg;
  scale: 0.85;
  transition: all 160ms cubic-bezier(0.3, 1.8, 0.5, 1);
}
.jaw,
.beak {
  transform-origin: 32px 16.5px;
  transition: rotate 70ms;
}
.brow {
  opacity: 0;
  translate: 0 -3px;
  transition: all 120ms;
}
.wing {
  transform-origin: 23px 21px;
}
.legs {
  transform-origin: 20px 30px;
  transition: scale 120ms;
}

[data-singing] .jaw {
  rotate: 30deg;
}
[data-singing] .beak {
  rotate: -16deg;
}
[data-singing] .head {
  rotate: -22deg !important;
}
[data-singing] .crest {
  rotate: 0deg;
  scale: 1.15;
}

[data-scolding] .body {
  animation: puff 420ms ease-out both;
}
[data-scolding] .crest {
  rotate: 6deg;
  scale: 1.35;
}
[data-scolding] .brow {
  opacity: 1;
  translate: 0 0;
}
[data-scolding] .eye {
  animation: none;
}
[data-scolding] .jaw {
  animation: nag 150ms ease-in-out 4 alternate;
}
[data-scolding] .wing {
  animation: flap 110ms ease-in-out 6 alternate;
}

[data-flying] .shadow {
  opacity: 0;
}
[data-flying] .legs {
  scale: 1 0.3;
}
[data-flying] .wing {
  animation: flap 75ms ease-in-out infinite alternate;
}
[data-flying] .eye,
[data-flying] .tilt {
  animation: none;
}
[data-flying] .turn {
  transition-duration: 110ms;
}
[data-flying='left'] .turn {
  scale: -1 1 !important;
}
[data-flying='right'] .turn {
  scale: 1 1 !important;
}

@keyframes breathe {
  50% {
    transform: scale(1.015, 1.035);
  }
}
@keyframes blink {
  0%,
  94%,
  100% {
    transform: none;
  }
  97% {
    transform: scaleY(0.08);
  }
}
@keyframes tilt {
  0%,
  58%,
  74%,
  100% {
    transform: none;
  }
  61%,
  71% {
    transform: rotate(-11deg) translateY(-0.5px);
  }
  84%,
  90% {
    transform: rotate(8deg);
  }
}
@keyframes puff {
  30%,
  100% {
    transform: scale(1.16, 1.14);
  }
}
@keyframes nag {
  to {
    transform: rotate(34deg);
  }
}
@keyframes flap {
  from {
    transform: rotate(62deg) scale(1.35, 1.1);
  }
  to {
    transform: rotate(-38deg) scale(1.35, 1.1);
  }
}
</style>
