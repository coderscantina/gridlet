<script setup lang="ts">
import { ClockIcon, SparklesIcon, TrophyIcon } from '@heroicons/vue/16/solid'
import { ArrowRightIcon, ChevronRightIcon } from '@heroicons/vue/20/solid'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { Button } from '@/components/ui/button'
import { usePlayer } from '@/core/player'
import { isFlawless, MAX_FREEZES, useProgress } from '@/core/progress'
import type { Game } from '@/core/registry'
import { formatTime } from '@/lib/utils'
import GameArt from './GameArt.vue'
import SnowflakeMark from './SnowflakeMark.vue'
import SolvedStatus from './SolvedStatus.vue'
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
  return times.length ? formatTime(Math.min(...times)) : null
})
const results = computed(() => Object.values(stats.value.daily))
/** What was reached so far. Without a value it shows as a dash. */
const tiles = computed(() => [
  { icon: ClockIcon, label: t('home.statsBest'), value: best.value },
  {
    icon: SparklesIcon,
    label: t('win.flawless'),
    value: results.value.length ? results.value.filter(isFlawless).length : null,
    of: results.value.length,
  },
  { icon: TrophyIcon, label: t('home.statsMax'), value: stats.value.maxStreak || null },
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

    <div class="@container flex flex-1 flex-col px-5 pt-4 pb-5">
      <div class="flex items-center justify-between gap-3">
        <h2 class="font-display text-[1.75rem] leading-tight font-bold tracking-tight">{{ t(`games.${game.id}.name`) }}</h2>
        <div class="flex h-9 shrink-0 items-center gap-2.5 rounded-xl bg-raised pr-2.5 pl-2">
          <p class="flex items-center gap-1.5" :title="streak.frozen ? t('streak.frozen') : undefined">
            <StreakFlame :count="streak.count" :frozen="streak.frozen" class="-mt-3 h-10 w-7" />
            <span
              class="font-display text-lg leading-none font-bold tabular-nums"
              :class="streak.frozen ? 'text-frost' : !streak.count && 'text-fg/35'"
            >
              {{ streak.count }}
            </span>
            <span class="sr-only">{{ t('home.dayStreak', streak.count) }}</span>
          </p>
          <p class="flex gap-0.5" :title="t('streak.freezes', stats.freezes)">
            <SnowflakeMark v-for="n in MAX_FREEZES" :key="n" class="size-4" :class="n <= stats.freezes ? 'text-frost' : 'text-fg/20'" />
            <span class="sr-only">{{ t('streak.freezes', stats.freezes) }}</span>
          </p>
        </div>
      </div>
      <p class="mt-1 flex-1 leading-snug text-pretty text-muted">{{ t(`games.${game.id}.tagline`) }}</p>

      <dl class="mt-4 grid grid-cols-3 gap-1.5">
        <div v-for="tile in tiles" :key="tile.label" class="flex flex-col-reverse gap-0.5 rounded-xl bg-(--a)/8 px-3 py-2.5">
          <dt class="truncate text-xs text-muted">{{ tile.label }}</dt>
          <dd class="flex items-center justify-between gap-1 font-display text-xl leading-6 font-bold tabular-nums">
            <span :class="!tile.value && 'text-fg/35'">
              {{ tile.value ?? '–' }}<span v-if="tile.of" class="font-sans text-xs font-semibold text-muted">/{{ tile.of }}</span>
            </span>
            <component
              :is="tile.icon"
              class="hidden size-4 shrink-0 @min-[18rem]:block"
              :class="tile.value ? 'text-(--a)' : 'text-fg/20'"
            />
          </dd>
        </div>
      </dl>

      <div class="mt-4 flex gap-2">
        <RouterLink
          v-if="today"
          :to="daily"
          class="flex h-11 min-w-0 flex-1 items-center justify-between gap-2 rounded-xl bg-linear-to-br from-(--a)/20 to-(--b)/10 pr-2.5 pl-3 ring-1 ring-(--a)/30 transition duration-150 outline-none hover:ring-(--a)/60 focus-visible:ring-fg/70 active:scale-[0.97]"
        >
          <SolvedStatus :result="today" class="text-lg" />
          <ChevronRightIcon class="hidden size-5 shrink-0 text-muted transition @min-[18rem]:block group-hover:translate-x-0.5" />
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
