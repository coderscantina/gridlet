<script setup lang="ts">
import { FireIcon, ShieldCheckIcon } from '@heroicons/vue/24/solid'
import { cn } from '@/lib/utils'

defineProps<{ count: number; frozen?: boolean; class?: string }>()
</script>

<template>
  <span :class="cn('relative inline-grid place-items-center', $props.class)">
    <span v-if="count > 0 && !frozen" class="absolute inset-0 animate-glow rounded-full bg-flame/40 blur-md" />
    <ShieldCheckIcon v-if="frozen" class="relative size-full text-frost" />
    <FireIcon v-else class="relative size-full" :class="count > 0 ? 'animate-flicker text-flame' : 'text-fg/20'" />
  </span>
</template>
