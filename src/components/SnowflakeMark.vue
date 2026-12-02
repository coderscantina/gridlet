<script setup lang="ts">
/** A streak freeze. Heroicons has no snowflake. */
</script>

<template>
  <svg
    viewBox="0 0 16 16"
    fill="none"
    stroke="currentColor"
    stroke-width="1.4"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
  >
    <path v-for="turn in 6" :key="turn" d="M8 8V1.2M5.9 2.5 8 4.6l2.1-2.1" :transform="`rotate(${turn * 60} 8 8)`" />
  </svg>
</template>
