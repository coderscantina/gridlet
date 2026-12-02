<script setup lang="ts">
import { PaintBrushIcon, PencilIcon, SparklesIcon } from '@heroicons/vue/16/solid'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'

const props = defineProps<{ reserve: number; drops: number; flawless: boolean; solved: boolean }>()
const { t } = useI18n()

const left = computed(() => Math.max(0, props.reserve - props.drops))
</script>

<template>
  <div class="flex h-6 items-center justify-between gap-4 text-sm font-semibold">
    <p class="flex items-center gap-1.5 transition-colors duration-300" :class="left ? 'text-(--a)' : 'text-muted'">
      <component :is="flawless ? SparklesIcon : left ? PaintBrushIcon : PencilIcon" class="size-4" aria-hidden="true" />
      {{ flawless ? t(solved ? 'win.flawless' : 'ink.flawless') : left ? t('ink.ink') : t('ink.chalk') }}
    </p>
    <div class="flex items-center gap-1" role="img" :aria-label="t('ink.left', { left, reserve })">
      <span
        v-for="i in reserve"
        :key="i"
        class="h-2.5 w-1.5 rounded-full transition duration-300"
        :class="i <= left ? 'bg-(--a)' : 'scale-y-50 bg-line'"
      />
    </div>
  </div>
</template>
