<script setup lang="ts">
/** The shine on a `JellyBox`. Once per SVG that has any. */
</script>

<template>
  <defs>
    <linearGradient id="jelly-gloss" x1="0" y1="0" x2="0" y2="1">
      <stop stop-color="#fff" stop-opacity="0.2" />
      <stop offset="0.5" stop-color="#fff" stop-opacity="0" />
    </linearGradient>
    <linearGradient id="jelly-rim" x1="0" y1="0" x2="0" y2="1">
      <stop stop-color="#fff" stop-opacity="0.55" />
      <stop offset="0.35" stop-color="#fff" stop-opacity="0" />
    </linearGradient>
  </defs>
</template>
