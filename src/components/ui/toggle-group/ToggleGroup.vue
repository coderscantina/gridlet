<script setup lang="ts" generic="T extends string">
import { ToggleGroupRoot } from 'reka-ui'

const model = defineModel<T>({ required: true })
</script>

<template>
  <ToggleGroupRoot
    :model-value="model"
    type="single"
    class="inline-flex gap-1 rounded-xl bg-surface p-1 ring-1 ring-line"
    @update:model-value="(value) => value && (model = value as T)"
  >
    <slot />
  </ToggleGroupRoot>
</template>
