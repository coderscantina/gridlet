<script setup lang="ts">
import { useClipboard, useTransition } from '@vueuse/core'
import { ArrowRight, Check, Share2, Snowflake, Sparkles, Trophy } from 'lucide-vue-next'
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import type { Grade } from '@/core/ink'
import { games, type Game } from '@/core/registry'
import { useProgress } from '@/core/progress'
import type { Difficulty, Mode } from '@/core/types'
import { formatTime } from '@/lib/utils'
import GradeIcon from './GradeIcon.vue'
import LeaderboardPanel from './LeaderboardPanel.vue'
import StreakFlame from './StreakFlame.vue'
import WeekStrip from './WeekStrip.vue'

const props = defineProps<{
  game: Game
  mode: Mode
  dayNumber: number
  difficulty: Difficulty
  seed: number
  ms: number
  hints: number
  grade?: Grade
  streak: number
  personalBest: boolean
  earnedFreeze: boolean
}>()
const emit = defineEmits<{ next: [] }>()
const open = defineModel<boolean>('open', { required: true })

const { t, tm, rt } = useI18n()
const progress = useProgress()
const { copy, copied } = useClipboard({ legacy: true })

const titles = computed(() => tm('win.titles') as unknown as string[])
const titleIndex = ref(Math.floor(Math.random() * 5))
const title = computed(() => rt(titles.value[titleIndex.value % titles.value.length]!))

const shownMs = useTransition(
  computed(() => (open.value ? props.ms : 0)),
  { duration: 900 },
)
const shownStreak = useTransition(
  computed(() => (open.value ? props.streak : 0)),
  { duration: 900, delay: 300 },
)

const upNext = computed(() => games.filter((g) => g.id !== props.game.id && !progress.dailyResult(g.id)))

/** Only a run without redraws is flawless, where those count. */
const noHints = computed(() => t(!props.grade || props.grade === 'stroke' ? 'win.noHints' : 'win.noHintsUsed'))

const gradeEmoji = { stroke: '🖌️', ink: '💧', chalk: '✏️' } satisfies Record<Grade, string>

async function share() {
  const ink = props.grade ? ` · ${gradeEmoji[props.grade]} ${t(`ink.${props.grade}`)}` : ''
  const name = t(`games.${props.game.id}.name`)
  const lines =
    props.mode === 'daily'
      ? [
          `${t('app.name')} · ${name} #${props.dayNumber}`,
          `⏱ ${formatTime(props.ms)} · ${props.hints ? `💡 ${t('play.hints', props.hints)}` : `✨ ${noHints}`}${ink}`,
          `🔥 ${t('win.shareStreak', { n: props.streak })}`,
        ]
      : [
          `${t('app.name')} · ${name} ${t('win.shareTraining')} (${t(`difficulty.${props.difficulty}`)})`,
          `⏱ ${formatTime(props.ms)}${ink}`,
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
      <div class="pointer-events-none absolute inset-x-0 top-0 h-40 bg-linear-to-b from-(--a)/25 to-transparent" />
      <div class="relative">
        <p class="text-sm font-semibold text-muted">
          {{ t(`games.${game.id}.name`) }} · {{ mode === 'daily' ? t('mode.daily', { n: dayNumber }) : t(`difficulty.${difficulty}`) }}
        </p>
        <DialogTitle class="mt-1 text-4xl">{{ title }}</DialogTitle>
        <DialogDescription class="sr-only">{{ t('win.time') }} {{ formatTime(ms) }}</DialogDescription>

        <p class="mt-5 bg-linear-to-br from-(--a) to-(--b) bg-clip-text font-display text-7xl font-extrabold text-transparent tabular-nums">
          {{ formatTime(shownMs) }}
        </p>

        <div class="mt-4 flex flex-wrap justify-center gap-2 text-sm font-semibold">
          <span v-if="personalBest" class="inline-flex animate-rise items-center gap-1.5 rounded-lg bg-flame/15 px-3 py-1.5 text-flame">
            <Trophy class="size-4" />{{ t('win.personalBest') }}
          </span>
          <span
            v-if="grade"
            class="inline-flex animate-rise items-center gap-1.5 rounded-lg px-3 py-1.5"
            :class="grade === 'chalk' ? 'bg-raised text-muted' : 'bg-(--a)/15 text-(--a)'"
          >
            <GradeIcon :grade="grade" class="size-4" />{{ t(`ink.${grade}`) }}
          </span>
          <span
            v-if="!hints"
            class="inline-flex animate-rise items-center gap-1.5 rounded-lg bg-success/15 px-3 py-1.5 text-success [animation-delay:120ms]"
          >
            <Sparkles class="size-4" />{{ noHints }}
          </span>
          <span v-else class="inline-flex animate-rise items-center gap-1.5 rounded-lg bg-raised px-3 py-1.5 text-muted">
            {{ t('play.hints', hints) }}
          </span>
          <span
            v-if="earnedFreeze"
            class="inline-flex animate-rise items-center gap-1.5 rounded-lg bg-frost/15 px-3 py-1.5 text-frost [animation-delay:240ms]"
          >
            <Snowflake class="size-4" />{{ t('win.freezeEarned') }}
          </span>
        </div>

        <div v-if="mode === 'daily'" class="mt-6 rounded-2xl bg-raised/60 p-4 ring-1 ring-line">
          <div class="flex items-center justify-center gap-3">
            <StreakFlame :count="streak" class="size-10" />
            <p class="font-display text-4xl font-extrabold tabular-nums">{{ Math.round(shownStreak) }}</p>
            <p class="text-left text-sm leading-tight font-semibold text-muted">{{ t('home.dayStreak', streak) }}</p>
          </div>
          <WeekStrip class="mt-4" :today="progress.today" :level="(day) => (progress.dailyResult(game.id, day) ? 1 : 0)" />
        </div>

        <LeaderboardPanel v-if="mode === 'daily'" class="mt-3" :game="game.id" :day="progress.today" />

        <Button variant="secondary" class="mt-5 w-full" @click="share">
          <Check v-if="copied" />
          <Share2 v-else />
          {{ copied ? t('win.copied') : t('win.share') }}
        </Button>

        <template v-if="mode === 'train'">
          <Button variant="accent" size="lg" class="mt-3 w-full" @click="emit('next')">
            {{ t('win.nextPuzzle') }}
            <ArrowRight />
          </Button>
        </template>
        <template v-else>
          <div v-if="upNext.length" class="mt-5 text-left">
            <p class="mb-2 text-xs font-semibold text-muted">{{ t('win.upNext') }}</p>
            <div class="grid gap-2">
              <RouterLink
                v-for="g in upNext"
                :key="g.id"
                :to="{ name: 'play', params: { gameId: g.id, mode: 'daily' } }"
                class="group flex items-center gap-3 rounded-2xl bg-raised p-3 ring-1 ring-line transition hover:ring-fg/40 focus-visible:ring-2 focus-visible:ring-fg/60 focus-visible:outline-none"
                :style="{ '--a': g.accent[0], '--b': g.accent[1] }"
              >
                <span class="grid size-10 place-items-center rounded-xl bg-linear-to-br from-(--a) to-(--b) text-ink">
                  <component :is="g.icon" class="size-5" />
                </span>
                <span class="flex-1">
                  <span class="block font-display font-bold">{{ t(`games.${g.id}.name`) }}</span>
                  <span class="block text-xs text-muted">{{ t(`games.${g.id}.tagline`) }}</span>
                </span>
                <ArrowRight class="size-5 text-muted transition group-hover:translate-x-1 group-hover:text-fg" />
              </RouterLink>
            </div>
          </div>
          <Button as-child variant="ghost" class="mt-3 w-full">
            <RouterLink :to="{ name: 'play', params: { gameId: game.id, mode: 'train' } }">{{ t('win.keepTraining') }}</RouterLink>
          </Button>
        </template>
      </div>
    </DialogContent>
  </Dialog>
</template>
