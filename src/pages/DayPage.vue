<script setup lang="ts">
import { useTransition } from '@vueuse/core'
import { ArrowRightIcon } from '@heroicons/vue/20/solid'
import { CalendarDaysIcon, ChevronLeftIcon, ChevronRightIcon } from '@heroicons/vue/24/outline'
import { computed, onMounted, ref, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'
import DaySeal from '@/components/DaySeal.vue'
import FriendsPanel from '@/components/FriendsPanel.vue'
import GameArt from '@/components/GameArt.vue'
import PageHeader from '@/components/PageHeader.vue'
import RunSegments from '@/components/RunSegments.vue'
import ShareButtons from '@/components/ShareButtons.vue'
import SolvedStatus from '@/components/SolvedStatus.vue'
import { Button } from '@/components/ui/button'
import { feedback, FINALE_MS } from '@/core/feedback'
import { isFlawless } from '@/core/journey'
import { celebrate } from '@/core/particles'
import { useProgress } from '@/core/progress'
import { games, type GameId } from '@/core/registry'
import { useRotation } from '@/core/rotation'
import { useRun } from '@/core/run'
import { useShare } from '@/core/share'
import { addDays, LAUNCH_DAY, puzzleNumber } from '@/lib/dates'
import { formatTime } from '@/lib/utils'

const props = defineProps<{ day: string }>()
const { t, locale } = useI18n()
const progress = useProgress()
const rotation = useRotation()
const run = useRun()
const { dayShare } = useShare()

const isToday = props.day === progress.today
const seal = useTemplateRef('seal')
const full = computed(() => run.isFull(props.day))
const solved = computed(() => run.solved(props.day))
const results = computed(() => solved.value.map((game) => progress.dailyResult(game.id, props.day)!))
const flawless = computed(() => full.value && results.value.every(isFlawless))
const next = computed(() => run.next(props.day))
const total = computed(() => results.value.reduce((sum, { ms }) => sum + ms, 0))
/** Solved games first, then the ones to play next. */
const rows = computed(() => {
  const open = [...rotation.picks.value, ...rotation.others.value].filter((game) => !solved.value.includes(game))
  return [...solved.value, ...open]
})

const dayParam = isToday ? undefined : props.day
const play = (gameId: GameId) => ({ name: 'play', params: { gameId, mode: 'daily', day: dayParam } })
const dayLink = (day: string) => ({ name: 'day', params: { day: day === progress.today ? undefined : day } })
const date = computed(() =>
  new Intl.DateTimeFormat(locale.value, { weekday: 'long', month: 'long', day: 'numeric', timeZone: 'UTC' }).format(
    new Date(`${props.day}T12:00:00Z`),
  ),
)
const title = computed(() => {
  if (flawless.value) return t('day.flawless')
  if (full.value) return t('day.full')
  return t('home.today', { done: solved.value.length, total: rotation.goal(props.day) })
})

/** The run was completed a moment ago: the picture fills up, and every game of the day plays its part. */
const fresh = run.finished.value === props.day
const counting = ref(!fresh)
const shownTotal = useTransition(
  computed(() => (counting.value ? total.value : 0)),
  { duration: fresh ? 1200 : 0 },
)
onMounted(() => {
  run.finished.value = null
  if (!fresh) return
  counting.value = true
  feedback.finale(solved.value.map((game) => game.id))
  setTimeout(
    () =>
      celebrate(
        seal.value,
        { x: 0.5, y: 0.5 },
        games.flatMap((game) => [...game.accent]),
      ),
    FINALE_MS,
  )
})
</script>

<template>
  <div class="relative min-h-dvh overflow-x-clip" style="--a: #5eead4; --b: #c084fc">
    <div
      class="pointer-events-none absolute -top-40 left-1/2 h-96 w-[60rem] -translate-x-1/2 rounded-full bg-linear-to-r from-(--a)/12 via-(--b)/12 to-flame/10 blur-3xl"
    />
    <div class="relative mx-auto max-w-lg px-4 pt-[env(safe-area-inset-top)] pb-[max(3rem,env(safe-area-inset-bottom))]">
      <PageHeader
        :title="t('day.number', { n: puzzleNumber(day) })"
        :back="{ name: isToday ? 'home' : 'progress' }"
        :back-label="t('common.back')"
      >
        <Button v-if="day > LAUNCH_DAY" as-child variant="ghost" size="icon" :aria-label="t('day.before')">
          <RouterLink :to="dayLink(addDays(day, -1))"><ChevronLeftIcon /></RouterLink>
        </Button>
        <Button v-if="!isToday" as-child variant="ghost" size="icon" :aria-label="t('day.after')">
          <RouterLink :to="dayLink(addDays(day, 1))"><ChevronRightIcon /></RouterLink>
        </Button>
        <Button as-child variant="ghost" size="icon" :aria-label="t('progress.title')">
          <RouterLink :to="{ name: 'progress' }"><CalendarDaysIcon /></RouterLink>
        </Button>
      </PageHeader>

      <section data-shot="day-hero" class="mt-4 text-center">
        <div ref="seal" class="mx-auto w-40 short:w-32">
          <DaySeal :day="day" :level="rotation.level(day)" :flawless="flawless" :animated="fresh" />
        </div>
        <p class="mt-5 text-muted">{{ date }}</p>
        <h2 class="mt-1 font-display text-4xl font-bold tracking-tight">{{ title }}</h2>
        <p v-if="full" class="mt-2 font-display text-2xl font-bold tabular-nums">
          <span class="sr-only">{{ t('day.total') }}</span>
          {{ formatTime(shownTotal) }}
        </p>
        <RunSegments v-else :day="day" class="mt-4 justify-center" />
      </section>

      <Button v-if="next" as-child variant="accent" size="lg" class="mt-6 w-full" :style="{ '--a': next.accent[0], '--b': next.accent[1] }">
        <RouterLink :to="play(next.id)">
          {{ t('run.next', { game: t(`games.${next.id}.name`) }) }}
          <ArrowRightIcon />
        </RouterLink>
      </Button>

      <ShareButtons v-if="solved.length" :result="dayShare(day)" class="mt-3" />

      <ul class="mt-6 grid gap-2">
        <li v-for="game in rows" :key="game.id" :style="{ '--a': game.accent[0], '--b': game.accent[1] }">
          <RouterLink
            :to="play(game.id)"
            class="flex items-center gap-3 rounded-2xl bg-surface p-3 pr-4 ring-1 ring-line transition outline-none hover:ring-(--a)/50 focus-visible:ring-fg/70"
          >
            <GameArt :game="game.id" class="size-11 shrink-0" :class="!solved.includes(game) && 'opacity-50 grayscale'" />
            <span class="min-w-0 flex-1 font-display text-lg leading-tight font-bold">{{ t(`games.${game.id}.name`) }}</span>
            <SolvedStatus v-if="progress.dailyResult(game.id, day)" :result="progress.dailyResult(game.id, day)!" class="text-[15px]" />
            <span v-else class="text-sm font-semibold text-muted">{{ t('day.play') }}</span>
          </RouterLink>
        </li>
      </ul>
      <FriendsPanel :day="day" class="mt-6" />
      <p v-if="!isToday" class="mt-4 text-sm leading-relaxed text-muted">{{ t('day.late') }}</p>
    </div>
  </div>
</template>
