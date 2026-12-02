<script setup lang="ts">
import { Flame, Snowflake } from 'lucide-vue-next'
import { cn } from '@/lib/utils'

defineProps<{ count: number; frozen?: boolean; class?: string }>()
</script>

<template>
  <span :class="cn('relative inline-grid place-items-center', $props.class)">
    <span v-if="count > 0 && !frozen" class="absolute inset-0 animate-glow rounded-full bg-flame/40 blur-md" />
    <Snowflake v-if="frozen" class="relative size-full text-frost" />
    <Flame v-else class="relative size-full" :class="count > 0 ? 'animate-flicker fill-flame/60 text-flame' : 'text-line'" />
  </span>
</template>
