<script setup lang="ts">
import { SparklesIcon } from '@heroicons/vue/16/solid'
import { CheckBadgeIcon } from '@heroicons/vue/24/solid'

const sparkles = [
  'top-0 -left-5 size-6',
  '-right-6 top-5 size-8 [animation-delay:700ms]',
  'bottom-0 -left-8 size-5 [animation-delay:1300ms]',
  '-right-3 bottom-0 size-4 [animation-delay:1900ms]',
]
</script>

<template>
  <div class="relative aspect-square" aria-hidden="true">
    <span class="absolute inset-2 animate-glow rounded-full bg-(--a) blur-2xl" />
    <svg class="absolute size-0">
      <linearGradient id="flawless" x1="0" y1="0" x2="1" y2="1">
        <stop stop-color="var(--a)" />
        <stop offset="1" stop-color="var(--b)" />
      </linearGradient>
    </svg>
    <span class="absolute inset-[24%] rounded-full bg-ink" />
    <CheckBadgeIcon class="relative size-full animate-pop fill-[url(#flawless)]" />
    <SparklesIcon v-for="sparkle in sparkles" :key="sparkle" class="absolute animate-twinkle text-(--b)" :class="sparkle" />
  </div>
</template>
