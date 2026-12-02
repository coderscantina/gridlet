<script setup lang="ts">
import { Brush, Droplet, Pencil } from 'lucide-vue-next'
import type { Grade } from '@/core/ink'

defineProps<{ grade: Grade }>()
const icons = { stroke: Brush, ink: Droplet, chalk: Pencil } satisfies Record<Grade, unknown>
</script>

<template>
  <component :is="icons[grade]" aria-hidden="true" />
</template>
