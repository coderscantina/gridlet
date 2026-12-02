<script setup lang="ts">
import { ShieldCheckIcon } from '@heroicons/vue/16/solid'
import { ArrowRightIcon, CheckCircleIcon } from '@heroicons/vue/20/solid'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { Button } from '@/components/ui/button'
import { usePlayer } from '@/core/player'
import { useProgress } from '@/core/progress'
import type { Game } from '@/core/registry'
import { formatTime } from '@/lib/utils'
import GameArt from './GameArt.vue'
import StreakFlame from './StreakFlame.vue'

const props = defineProps<{ game: Game; index: number }>()
const { t } = useI18n()
const progress = useProgress()
const { player } = usePlayer()

const today = computed(() => progress.dailyResult(props.game.id))
const streak = computed(() => progress.streak(props.game.id))
const stats = computed(() => progress.stats(props.game.id))
const best = computed(() => {
  const times = Object.values(stats.value.bestMs)
  return times.length ? formatTime(Math.min(...times)) : '–'
})
const tiles = computed(() => [
  { label: t('home.statsSolved'), value: Object.keys(stats.value.daily).length },
  { label: t('home.statsBest'), value: best.value },
  { label: t('home.statsMax'), value: stats.value.maxStreak },
])
const daily = computed(() => ({ name: 'play', params: { gameId: props.game.id, mode: 'daily' } }))
const practice = computed(() => ({ name: 'play', params: { gameId: props.game.id, mode: 'train' } }))
</script>

<template>
  <article
    class="group flex animate-rise flex-col overflow-hidden rounded-2xl bg-surface ring-1 ring-line transition duration-300 hover:-translate-y-1 hover:shadow-[0_24px_60px_-30px_var(--a)] hover:ring-(--a)/50"
    :style="{ '--a': game.accent[0], '--b': game.accent[1], animationDelay: `${index * 90}ms` }"
  >
    <RouterLink
      :to="today ? practice : daily"
      tabindex="-1"
      aria-hidden="true"
      class="grid place-items-center bg-linear-to-br from-(--a)/25 via-(--b)/10 to-transparent py-6"
    >
      <GameArt
        :game="game.id"
        class="w-24 drop-shadow-[0_10px_24px_rgb(0_0_0/0.35)] transition-transform duration-500 ease-[cubic-bezier(0.34,1.8,0.64,1)] group-hover:scale-110 group-hover:-rotate-3"
      />
    </RouterLink>

    <div class="flex flex-1 flex-col px-5 pt-4 pb-5">
      <div class="flex items-center justify-between gap-3">
        <h2 class="font-display text-[1.75rem] leading-tight font-bold tracking-tight">{{ t(`games.${game.id}.name`) }}</h2>
        <span class="flex shrink-0 items-center gap-2.5 rounded-lg bg-raised px-2.5 py-1 text-sm font-semibold tabular-nums">
          <span class="flex items-center gap-1" :title="streak.frozen ? t('streak.frozen') : undefined">
            <StreakFlame :count="streak.count" :frozen="streak.frozen" class="size-4" />
            {{ streak.count }}
          </span>
          <span class="flex items-center gap-1 text-muted" :title="t('streak.freezes', stats.freezes)">
            <ShieldCheckIcon class="size-4" :class="stats.freezes ? 'text-frost' : 'text-fg/30'" />
            {{ stats.freezes }}
          </span>
        </span>
      </div>
      <p class="mt-1 line-clamp-2 min-h-[2lh] leading-snug text-muted">{{ t(`games.${game.id}.tagline`) }}</p>

      <dl class="mt-4 grid grid-cols-3 gap-1.5">
        <div v-for="tile in tiles" :key="tile.label" class="flex flex-col-reverse rounded-lg bg-raised/50 px-3 py-2">
          <dt class="truncate text-xs text-muted">{{ tile.label }}</dt>
          <dd class="font-display text-lg leading-tight font-bold tabular-nums">{{ tile.value }}</dd>
        </div>
      </dl>

      <div class="mt-5 flex gap-2">
        <RouterLink
          v-if="today"
          :to="daily"
          class="flex h-11 flex-1 items-center gap-2 rounded-xl bg-success/8 px-4 font-semibold text-success tabular-nums ring-1 ring-success/30 transition-colors duration-100 hover:bg-success/12 focus-visible:ring-fg/70 focus-visible:outline-none"
        >
          <CheckCircleIcon class="size-5" />
          {{ t('home.solvedIn', { time: formatTime(today.ms) }) }}
        </RouterLink>
        <Button v-else as-child variant="accent" class="flex-1">
          <RouterLink :to="daily">
            {{ player ? t('home.playDaily') : t('home.joinToPlay') }}
            <ArrowRightIcon class="transition group-hover:translate-x-0.5" />
          </RouterLink>
        </Button>
        <Button as-child variant="secondary">
          <RouterLink :to="practice">{{ t('home.train') }}</RouterLink>
        </Button>
      </div>
    </div>
  </article>
</template>
