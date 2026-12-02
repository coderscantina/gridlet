<script setup lang="ts">
import { useIntervalFn, useNow } from '@vueuse/core'
import { ClockIcon } from '@heroicons/vue/16/solid'
import { ArrowRightIcon } from '@heroicons/vue/20/solid'
import { AdjustmentsHorizontalIcon, CalendarDaysIcon, UserCircleIcon } from '@heroicons/vue/24/outline'
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import AppControls from '@/components/AppControls.vue'
import FreezeMarks from '@/components/FreezeMarks.vue'
import FriendsPanel from '@/components/FriendsPanel.vue'
import GameCard from '@/components/GameCard.vue'
import GameRow from '@/components/GameRow.vue'
import GridletMark from '@/components/GridletMark.vue'
import InstallButton from '@/components/InstallButton.vue'
import RotationDialog from '@/components/RotationDialog.vue'
import RunSegments from '@/components/RunSegments.vue'
import StreakFlame from '@/components/StreakFlame.vue'
import WeekStrip from '@/components/WeekStrip.vue'
import { Button } from '@/components/ui/button'
import { usePlayer } from '@/core/player'
import { useProgress } from '@/core/progress'
import { useRotation } from '@/core/rotation'
import { useRun } from '@/core/run'
import { MAX_FREEZES } from '@/core/streak'
import { msUntilTomorrow } from '@/lib/dates'
import { formatTime } from '@/lib/utils'

const { t, locale } = useI18n()
const progress = useProgress()
const { picks, others, level } = useRotation()
const run = useRun()
const choosing = ref(false)
const streak = progress.overallStreak

/** Gridlet is published by Coder's Cantina. Its website has these pages in English only. */
const legal = {
  imprint: 'https://www.coderscantina.com/legal/imprint',
  privacy: 'https://www.coderscantina.com/legal/gridlet-privacy',
} as const

const { player, openDialog } = usePlayer()
const now = useNow({ scheduler: (cb) => useIntervalFn(cb, 1000) })

const dateLabel = computed(() =>
  new Intl.DateTimeFormat(locale.value, { weekday: 'long', month: 'long', day: 'numeric' }).format(now.value),
)
/** Greeting per time of day, each until the hour it ends. */
const greetings = [
  [5, 'night'],
  [8, 'early'],
  [11, 'morning'],
  [14, 'lunch'],
  [18, 'afternoon'],
  [22, 'evening'],
  [24, 'late'],
] as const
const greeting = computed(() => {
  const hour = now.value.getHours()
  return t(`home.greeting.${greetings.find(([end]) => hour < end)![1]}`)
})
const solvedToday = computed(() => run.solved(progress.today))
const next = computed(() => run.next(progress.today))
const runLabel = computed(() => {
  if (!next.value) return t('run.see')
  return solvedToday.value.length ? t('run.next', { game: t(`games.${next.value.id}.name`) }) : t('run.start')
})
const countdown = computed(() => formatTime(msUntilTomorrow(now.value)))
</script>

<template>
  <div class="relative min-h-dvh overflow-x-clip" style="--a: #5eead4; --b: #c084fc">
    <div
      class="pointer-events-none absolute -top-40 left-1/2 h-96 w-[60rem] -translate-x-1/2 rounded-full bg-linear-to-r from-(--a)/12 via-(--b)/12 to-flame/10 blur-3xl"
    />

    <div class="relative mx-auto max-w-5xl px-4 pt-[env(safe-area-inset-top)] pb-[max(4rem,env(safe-area-inset-bottom))] sm:px-6">
      <header data-shot="home-header" class="flex items-center justify-between py-5">
        <RouterLink
          to="/"
          class="flex items-center gap-2 rounded-lg font-display text-xl font-bold tracking-tight focus-visible:ring-2 focus-visible:ring-fg/60 focus-visible:outline-none"
        >
          <GridletMark class="size-7" />
          <span class="max-[359px]:sr-only">{{ t('app.name') }}</span>
        </RouterLink>
        <div class="flex items-center gap-1">
          <InstallButton />
          <AppControls />
          <Button
            variant="ghost"
            size="icon"
            :aria-label="player ? t('account.open', { name: player.name }) : t('account.joinTitle')"
            @click="openDialog()"
          >
            <UserCircleIcon :class="player && 'text-success'" />
          </Button>
        </div>
      </header>

      <section data-shot="home-hero" class="mt-8 grid gap-8 md:grid-cols-[1fr_24rem] md:items-end">
        <div class="animate-rise">
          <p class="text-muted capitalize">{{ dateLabel }}</p>
          <h1 class="mt-1 font-display text-5xl font-bold tracking-tight sm:text-6xl">{{ greeting }}</h1>
          <div class="mt-5 flex flex-wrap items-center gap-3">
            <RunSegments :day="progress.today" />
            <p class="text-lg text-muted">
              {{ !next ? t('home.allDone') : t('home.today', { done: solvedToday.length, total: picks.length }) }}
            </p>
          </div>
          <Button as-child :variant="next ? 'accent' : 'secondary'" size="lg" class="mt-6 w-full sm:w-auto">
            <RouterLink :to="next ? { name: 'play', params: { gameId: next.id, mode: 'daily' } } : { name: 'day' }">
              {{ runLabel }}
              <ArrowRightIcon />
            </RouterLink>
          </Button>
        </div>

        <div class="animate-rise rounded-2xl bg-surface/90 p-5 ring-1 ring-line [animation-delay:120ms]">
          <div class="flex items-center gap-3">
            <StreakFlame :count="streak.count" :frozen="streak.frozen" large class="h-24 w-18" />
            <div class="relative">
              <p class="font-display text-6xl leading-none font-bold tabular-nums">{{ streak.count }}</p>
              <p class="mt-1 text-sm font-semibold whitespace-nowrap text-muted">{{ t('home.dayStreak', streak.count) }}</p>
            </div>
            <FreezeMarks :ready="streak.freezes" class="ml-auto self-start" />
          </div>
          <div class="mt-4 mb-3 flex items-center justify-between gap-3 text-xs font-semibold text-muted">
            <p>{{ t('home.week') }}</p>
            <p class="flex items-center gap-1.5 rounded-lg bg-raised px-2.5 py-1 tabular-nums">
              <ClockIcon class="size-3.5" />
              {{ t('home.nextIn', { time: countdown }) }}
            </p>
          </div>
          <WeekStrip :today="progress.today" :level="level" :covered="streak.covered" />
          <Button as-child class="mt-4 w-full">
            <RouterLink :to="{ name: 'progress' }">
              <CalendarDaysIcon />
              {{ t('progress.title') }}
            </RouterLink>
          </Button>
        </div>
      </section>

      <section data-shot="home-games" class="mt-12">
        <div class="mb-4 flex items-center justify-between gap-3">
          <h2 class="font-display text-xl font-bold tracking-tight">{{ t('rotation.title') }}</h2>
          <Button size="sm" @click="choosing = true">
            <AdjustmentsHorizontalIcon />
            {{ t('rotation.choose') }}
          </Button>
        </div>
        <div class="grid gap-5 sm:grid-cols-2" :class="picks.length % 3 === 0 && 'lg:grid-cols-3'">
          <GameCard v-for="(game, i) in picks" :key="game.id" :game="game" :index="i" />
        </div>
      </section>

      <section v-if="others.length" data-shot="home-others" class="mt-10">
        <h2 class="mb-4 font-display text-xl font-bold tracking-tight">{{ t('rotation.others') }}</h2>
        <div class="grid gap-3 sm:grid-cols-2">
          <GameRow v-for="game in others" :key="game.id" :game="game" />
        </div>
      </section>

      <FriendsPanel :day="progress.today" class="mt-10 max-w-2xl" />

      <p class="mt-12 max-w-2xl text-sm leading-relaxed text-muted">{{ t('home.streakRules', { max: MAX_FREEZES }) }}</p>

      <footer class="mt-8 flex gap-6 border-t border-line pt-3 text-sm text-muted">
        <a
          v-for="(href, page) in legal"
          :key="page"
          :href="href"
          target="_blank"
          rel="noopener"
          class="rounded-lg py-2 transition-colors outline-none hover:text-fg focus-visible:ring-1 focus-visible:ring-fg/70"
        >
          {{ t(`legal.${page}`) }}
        </a>
      </footer>
    </div>
    <RotationDialog v-model:open="choosing" />
  </div>
</template>
