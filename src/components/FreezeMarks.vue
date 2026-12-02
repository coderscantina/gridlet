<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { MAX_FREEZES } from '@/core/streak'
import SnowflakeMark from './SnowflakeMark.vue'

/** One snowflake per freeze a streak can have, grey when it isn't earned. */
defineProps<{ ready: number }>()
const { t } = useI18n()
</script>

<template>
  <p class="flex gap-0.5" :title="t('streak.freezes', ready)">
    <SnowflakeMark v-for="n in MAX_FREEZES" :key="n" class="size-4" :class="n <= ready ? 'text-frost' : 'text-fg/20'" />
    <span class="sr-only">{{ t('streak.freezes', ready) }}</span>
  </p>
</template>
