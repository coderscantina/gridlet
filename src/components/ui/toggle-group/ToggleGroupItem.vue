<script setup lang="ts">
import { ToggleGroupItem } from 'reka-ui'

defineProps<{ value: string }>()
</script>

<template>
  <ToggleGroupItem
    :value="value"
    class="h-8 cursor-pointer rounded-lg px-3 text-sm font-semibold text-muted transition outline-none hover:text-fg focus-visible:ring-2 focus-visible:ring-fg/60 data-[state=on]:bg-raised data-[state=on]:text-fg data-[state=on]:shadow-sm"
  >
    <slot />
  </ToggleGroupItem>
</template>
