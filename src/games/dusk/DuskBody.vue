<script setup lang="ts">
import { MOON } from './rules'

/** A sun or a moon around 0/0, one cell wide. The same drop of goo is both: its rays are drawn in, and the sky takes a bite of it. */
defineProps<{
  kind: number
  /** The colour behind it, which shows where the moon is bitten off. */
  sky: string
}>()
</script>

<template>
  <g class="body" :class="kind === MOON && 'moon'">
    <g v-for="i in 8" :key="i" :transform="`rotate(${i * 45})`">
      <path
        class="ray"
        d="M-.085-.17Q-.048-.21-.043-.305A.043.043 0 0 1 .043-.305Q.048-.21.085-.17Z"
        :style="{ transitionDelay: `${i * 14}ms` }"
      />
    </g>
    <circle class="disc" r="0.215" />
    <ellipse class="shine" cx="-0.07" cy="-0.09" rx="0.055" ry="0.032" transform="rotate(-38 -0.07 -0.09)" />
    <g :fill="sky" class="transition-[fill] duration-200 ease-out"><circle class="bite" r="0.23" /></g>
  </g>
</template>

<style scoped>
.body {
  --goo: cubic-bezier(0.34, 1.9, 0.5, 1);
  fill: var(--sun);
  transition:
    fill 220ms,
    rotate 460ms var(--goo);
}
.ray {
  transition: scale 340ms var(--goo);
}
.disc {
  transition: scale 420ms var(--goo);
}
.shine {
  fill: #fff;
  fill-opacity: 0.6;
  transition: translate 420ms var(--goo);
}
/* Waits outside the disc, up to the right. */
.bite {
  translate: 0.18px -0.18px;
  scale: 0;
  transition:
    translate 420ms var(--goo),
    scale 260ms ease-out;
}
.moon {
  fill: var(--moon);
  rotate: -14deg;
}
.moon .ray {
  scale: 0.5;
}
.moon .disc {
  scale: 1.4;
}
.moon .shine {
  translate: -0.1px 0.06px;
}
.moon .bite {
  translate: 0.135px -0.09px;
  scale: 1;
}
</style>
