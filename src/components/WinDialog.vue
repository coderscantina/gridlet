<script setup lang="ts">
import { useClipboard, useTransition } from '@vueuse/core'
import { LightBulbIcon, PaintBrushIcon, PencilIcon, StarIcon, TrophyIcon } from '@heroicons/vue/16/solid'
import { ArrowRightIcon, CheckIcon, ShareIcon } from '@heroicons/vue/20/solid'
import { computed, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { burst } from '@/core/particles'
import { useProgress } from '@/core/progress'
import type { Game } from '@/core/registry'
import { useRun } from '@/core/run'
import type { Difficulty, Mode } from '@/core/types'
import { puzzleNumber } from '@/lib/dates'
import { prefersCalm } from '@/lib/motion'
import { formatTime } from '@/lib/utils'
import { FlawlessEmblem, nextPraise } from './emblems'
import LeaderboardPanel from './LeaderboardPanel.vue'
import SnowflakeMark from './SnowflakeMark.vue'
import StreakFlame from './StreakFlame.vue'
import WeekStrip from './WeekStrip.vue'

const props = defineProps<{
  game: Game
  mode: Mode
  day: string
  /** Played after its day was over. */
  late: boolean
  /** Ranks and emblems this run earned. */
  news: string[]
  difficulty: Difficulty
  seed: number
  ms: number
  hints: number
  /** Ink spent on corrections. */
  drops: number
  dry: boolean
  streak: number
  personalBest: boolean
  earnedFreeze: boolean
}>()
const emit = defineEmits<{ next: [] }>()
const open = defineModel<boolean>('open', { required: true })

const { t } = useI18n()
const progress = useProgress()
const run = useRun()
const { copy, copied } = useClipboard({ legacy: true })

const praise = nextPraise()
const flawless = computed(() => !props.hints && !props.drops)
const title = computed(() => (flawless.value ? t('win.flawlessTitle') : t(`win.titles.${praise.title}`)))

const time = useTemplateRef('time')
/** The clock has counted up to the result and lands on it. */
function landTime() {
  if (!open.value || !time.value || prefersCalm()) return
  time.value.animate([{ scale: 1 }, { offset: 0.3, scale: 1.14 }, { offset: 0.6, scale: 0.97 }, { scale: 1 }], {
    duration: 420,
    easing: 'ease-out',
  })
  for (const [x, angle] of [
    [0.08, Math.PI],
    [0.92, 0],
  ] as const)
    burst(
      time.value,
      { x, y: 0.5 },
      {
        shape: 'star',
        colors: ['--a', '--b', '#ffffff'],
        count: 12,
        size: [5, 12],
        life: [400, 900],
        speed: [80, 320],
        angle,
        spread: 1.5,
        drag: 0.8,
        gravity: 220,
      },
    )
}

const shownMs = useTransition(
  computed(() => (open.value ? props.ms : 0)),
  { duration: 900, onFinished: landTime },
)
const shownStreak = useTransition(
  computed(() => (open.value ? props.streak : 0)),
  { duration: 900, delay: 300 },
)

const next = computed(() => run.next(props.day))
const dayParam = computed(() => (props.late ? props.day : undefined))

/** What kept the run from being flawless. */
const flaws = computed(() => [
  ...(props.hints ? [{ icon: LightBulbIcon, emoji: '💡', label: t('play.hints', props.hints) }] : []),
  ...(props.dry
    ? [{ icon: PencilIcon, emoji: '✏️', label: t('ink.chalk') }]
    : props.drops
      ? [{ icon: PaintBrushIcon, emoji: '💧', label: t('ink.corrected') }]
      : []),
])

async function share() {
  const quality = flawless.value ? [`✨ ${t('win.flawless')}`] : flaws.value.map(({ emoji, label }) => `${emoji} ${label}`)
  const result = [`⏱ ${formatTime(props.ms)}`, ...quality].join(' · ')
  const name = t(`games.${props.game.id}.name`)
  const lines =
    props.mode === 'daily'
      ? [`${t('app.name')} · ${name} #${puzzleNumber(props.day)}`, result, `🔥 ${t('win.shareStreak', { n: props.streak })}`]
      : [
          `${t('app.name')} · ${name} ${t('win.shareTraining')} (${t(`difficulty.${props.difficulty}`)})`,
          result,
          t('win.challenge'),
          `${location.origin}/play/${props.game.id}/train?seed=${props.seed}&level=${props.difficulty}`,
        ]
  const text = lines.join('\n')
  if (navigator.share && matchMedia('(pointer: coarse)').matches) {
    await navigator.share({ text }).catch(() => undefined)
  } else {
    await copy(text)
  }
}
</script>

<template>
  <Dialog v-model:open="open">
    <DialogContent class="text-center" :style="{ '--a': game.accent[0], '--b': game.accent[1] }">
      <div
        class="pointer-events-none absolute inset-x-0 top-0 h-64 bg-linear-to-b to-transparent"
        :class="flawless ? 'from-(--a)/28' : 'from-(--a)/18'"
      />
      <div class="relative">
        <p class="text-sm font-semibold text-fg/85">
          {{ t(`games.${game.id}.name`) }} ·
          {{ mode === 'daily' ? t('mode.daily', { n: puzzleNumber(day) }) : t(`difficulty.${difficulty}`) }}
        </p>
        <component :is="flawless ? FlawlessEmblem : praise.emblem" class="mx-auto mt-5 mb-3 w-24 short:w-20" />
        <DialogTitle class="mt-1 animate-stamp text-4xl [animation-delay:320ms]">{{ title }}</DialogTitle>
        <p v-if="flawless" class="mt-1 animate-rise font-semibold text-fg/85 [animation-delay:420ms]">{{ t('win.flawlessLead') }}</p>
        <DialogDescription class="sr-only">{{ t('win.time') }} {{ formatTime(ms) }}</DialogDescription>

        <p
          ref="time"
          class="mx-auto mt-5 w-fit bg-linear-to-br from-[color-mix(in_oklab,var(--a)_80%,white)] to-[color-mix(in_oklab,var(--b)_80%,white)] bg-clip-text font-display text-7xl font-extrabold text-transparent tabular-nums"
        >
          {{ formatTime(shownMs) }}
        </p>

        <div class="mt-4 flex flex-wrap justify-center gap-2 text-sm font-semibold">
          <span
            v-if="personalBest"
            class="inline-flex animate-rise items-center gap-1.5 rounded-lg bg-flame px-3 py-1.5 text-ink [animation-delay:250ms]"
          >
            <TrophyIcon class="size-4" />{{ t('win.personalBest') }}
          </span>
          <span
            v-for="flaw in flaws"
            :key="flaw.label"
            class="inline-flex animate-rise items-center gap-1.5 rounded-lg bg-fg/12 px-3 py-1.5 text-fg [animation-delay:250ms]"
          >
            <component :is="flaw.icon" class="size-4" />{{ flaw.label }}
          </span>
          <span
            v-if="earnedFreeze"
            class="inline-flex animate-rise items-center gap-1.5 rounded-lg bg-frost px-3 py-1.5 text-ink [animation-delay:350ms]"
          >
            <SnowflakeMark class="size-4" />{{ t('win.freezeEarned') }}
          </span>
          <span
            v-for="(item, i) in news"
            :key="item"
            class="inline-flex animate-rise items-center gap-1.5 rounded-lg bg-linear-to-br from-(--a) to-(--b) px-3 py-1.5 text-ink"
            :style="{ animationDelay: `${450 + i * 100}ms` }"
          >
            <StarIcon class="size-4" />{{ item }}
          </span>
        </div>

        <div v-if="mode === 'daily' && !late" class="mt-6 animate-rise rounded-2xl bg-ink/60 p-4 ring-1 ring-line [animation-delay:300ms]">
          <div class="flex items-center justify-center gap-3">
            <StreakFlame :count="streak" embers class="h-16 w-12" />
            <p class="font-display text-4xl font-extrabold tabular-nums">{{ Math.round(shownStreak) }}</p>
            <p class="text-left text-sm leading-tight font-semibold text-fg/85">{{ t('home.dayStreak', streak) }}</p>
          </div>
          <WeekStrip class="mt-4" :today="day" :level="(key) => (progress.dailyResult(game.id, key) ? 1 : 0)" />
        </div>

        <LeaderboardPanel v-if="mode === 'daily' && !late" class="mt-3 animate-rise [animation-delay:380ms]" :game="game.id" :day="day" />

        <Button variant="secondary" class="mt-5 w-full" @click="share">
          <CheckIcon v-if="copied" />
          <ShareIcon v-else />
          {{ copied ? t('win.copied') : t('win.share') }}
        </Button>

        <Button v-if="mode === 'daily'" as-child variant="ghost" class="mt-2 w-full">
          <RouterLink :to="{ name: 'play', params: { gameId: game.id, mode: 'train' } }">{{ t('win.keepTraining') }}</RouterLink>
        </Button>

        <div class="sticky -bottom-6 -mx-6 mt-2 -mb-6 bg-linear-to-t from-surface from-75% to-transparent px-6 pt-6 pb-6">
          <Button v-if="mode === 'train'" variant="accent" size="lg" class="w-full" @click="emit('next')">
            {{ t('win.nextPuzzle') }}
            <ArrowRightIcon />
          </Button>
          <Button
            v-else
            as-child
            variant="accent"
            size="lg"
            class="w-full"
            :style="next && { '--a': next.accent[0], '--b': next.accent[1] }"
          >
            <RouterLink v-if="next" :to="{ name: 'play', params: { gameId: next.id, mode: 'daily', day: dayParam } }">
              {{ t('run.next', { game: t(`games.${next.id}.name`) }) }}
              <ArrowRightIcon />
            </RouterLink>
            <RouterLink v-else :to="{ name: 'day', params: { day: dayParam } }">
              {{ t(run.finished.value === day ? 'run.finish' : 'run.see') }}
              <ArrowRightIcon />
            </RouterLink>
          </Button>
        </div>
      </div>
    </DialogContent>
  </Dialog>
</template>
