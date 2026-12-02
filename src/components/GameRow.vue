<script setup lang="ts">
import { CheckCircleIcon } from '@heroicons/vue/16/solid'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { Button } from '@/components/ui/button'
import { useProgress } from '@/core/progress'
import type { Game } from '@/core/registry'
import { formatTime } from '@/lib/utils'
import GameArt from './GameArt.vue'

/** A game outside the rotation: the same links as its card, in one row. */
const props = defineProps<{ game: Game }>()
const { t } = useI18n()
const progress = useProgress()
const today = computed(() => progress.dailyResult(props.game.id))
const link = (mode: 'daily' | 'train') => ({ name: 'play', params: { gameId: props.game.id, mode } })
</script>

<template>
  <article
    class="flex items-center gap-3 rounded-2xl bg-surface p-3 ring-1 ring-line transition hover:ring-(--a)/50"
    :style="{ '--a': game.accent[0], '--b': game.accent[1] }"
  >
    <RouterLink
      :to="link('daily')"
      class="flex min-w-0 flex-1 items-center gap-3 rounded-xl outline-none focus-visible:ring-1 focus-visible:ring-fg/70"
    >
      <GameArt :game="game.id" class="size-13 shrink-0" />
      <span class="min-w-0">
        <span class="block font-display text-lg leading-tight font-bold">{{ t(`games.${game.id}.name`) }}</span>
        <span v-if="today" class="flex items-center gap-1 text-sm font-semibold text-success tabular-nums">
          <CheckCircleIcon class="size-4" />{{ t('home.solvedIn', { time: formatTime(today.ms) }) }}
        </span>
        <span v-else class="block truncate text-sm text-muted">{{ t('home.playDaily') }}</span>
      </span>
    </RouterLink>
    <Button as-child size="sm">
      <RouterLink :to="link('train')">{{ t('home.train') }}</RouterLink>
    </Button>
  </article>
</template>
