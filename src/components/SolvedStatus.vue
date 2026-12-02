<script setup lang="ts">
import { CheckBadgeIcon, CheckCircleIcon } from '@heroicons/vue/20/solid'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { isFlawless } from '@/core/journey'
import type { DailyResult } from '@/core/progress'
import { formatTime } from '@/lib/utils'

/** How today's daily went. Scales with the font size, and takes the game's colour from `--a`. */
const props = defineProps<{ result: DailyResult }>()
const { t } = useI18n()
const flawless = computed(() => isFlawless(props.result))
</script>

<template>
  <span class="flex min-w-0 items-center gap-[0.4em]">
    <component :is="flawless ? CheckBadgeIcon : CheckCircleIcon" class="size-[1.35em] shrink-0 text-(--a)" />
    <span class="font-display font-bold tabular-nums">{{ formatTime(result.ms) }}</span>
    <span class="truncate text-[max(0.8em,13px)] font-semibold text-muted">{{ flawless ? t('win.flawless') : t('home.solved') }}</span>
  </span>
</template>
