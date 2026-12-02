<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { gradeOf, reserveOf } from '@/core/ink'
import GradeIcon from './GradeIcon.vue'

const props = defineProps<{ cells: number; redraws: number }>()
const { t } = useI18n()

const grade = computed(() => gradeOf(props.cells, props.redraws))
const reserve = computed(() => reserveOf(props.cells))
const left = computed(() => Math.max(0, reserve.value - props.redraws))
</script>

<template>
  <div class="flex h-6 items-center justify-between gap-4 text-sm font-semibold">
    <p class="flex items-center gap-1.5 transition-colors duration-300" :class="grade === 'chalk' ? 'text-muted' : 'text-(--a)'">
      <GradeIcon :grade="grade" class="size-4" />
      {{ t(`ink.${grade}`) }}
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
