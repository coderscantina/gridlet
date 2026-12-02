<script setup lang="ts">
import { ChevronLeftIcon } from '@heroicons/vue/24/outline'
import type { RouteLocationRaw } from 'vue-router'
import { Button } from '@/components/ui/button'

defineProps<{ title: string; back: RouteLocationRaw; backLabel: string }>()
</script>

<template>
  <header class="flex items-center gap-2 py-3 sm:py-4">
    <Button as-child variant="ghost" size="icon" :aria-label="backLabel">
      <RouterLink :to="back"><ChevronLeftIcon class="size-6!" /></RouterLink>
    </Button>
    <h1 class="min-w-0 flex-1 truncate font-display text-xl leading-tight font-bold">{{ title }}</h1>
    <slot />
  </header>
</template>
