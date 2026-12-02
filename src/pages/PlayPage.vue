<script setup lang="ts">
import { onKeyStroke, useDocumentVisibility, useEventListener } from '@vueuse/core'
import { ArrowPathIcon, ArrowUturnLeftIcon, ArrowsRightLeftIcon, LightBulbIcon } from '@heroicons/vue/20/solid'
import { ChevronLeftIcon, QuestionMarkCircleIcon } from '@heroicons/vue/24/outline'
import { computed, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import AppControls from '@/components/AppControls.vue'
import HapticSwitch from '@/components/HapticSwitch.vue'
import InkGauge from '@/components/InkGauge.vue'
import RulesDialog from '@/components/RulesDialog.vue'
import WinDialog from '@/components/WinDialog.vue'
import { Button } from '@/components/ui/button'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { dailyDifficulty, dailySeed } from '@/core/daily'
import { tuneTo } from '@/core/audio'
import { feedback, WAVE_MS } from '@/core/feedback'
import { draw, drawHint, dropsOf, freshInk, goBack, inkReserve, inkSpent, spill, type Ink } from '@/core/ink'
import { startMusic } from '@/core/music'
import { useOutbox } from '@/core/outbox'
import { useProgress, type WinOutcome } from '@/core/progress'
import { celebrate } from '@/core/particles'
import { findGame } from '@/core/registry'
import { useRun } from '@/core/run'
import { loadSession, saveSession } from '@/core/session'
import { useSettings } from '@/core/settings'
import { useStopwatch } from '@/core/stopwatch'
import { CLEAN_TRACK, mark } from '@/core/track'
import { difficulties, type Difficulty, type GameDefinition, type Mode } from '@/core/types'
import { puzzleNumber } from '@/lib/dates'
import { randomSeed } from '@/lib/random'
import { formatTime } from '@/lib/utils'

const props = defineProps<{ gameId: string; mode: Mode; day?: string }>()

const route = useRoute()
const router = useRouter()
const { t } = useI18n()
const progress = useProgress()
const outbox = useOutbox()
const settings = useSettings()
const journey = useRun()

const entry = findGame(props.gameId)!
const game: GameDefinition = entry
const isDaily = props.mode === 'daily'
const day = props.day || progress.today
/** Played from the calendar, after its day was over. */
const late = day !== progress.today
const difficulty = (isDaily ? dailyDifficulty(day) : route.query.level) as Difficulty
const seed = isDaily ? dailySeed(entry.id, day) : Number(route.query.seed)
const puzzle = game.generate(seed, difficulty, isDaily ? day : undefined)

const earlier = isDaily ? progress.dailyResult(game.id, day) : undefined
const session = isDaily ? loadSession(game.id, day) : null
const state = shallowRef(session?.state ?? (earlier ? solution() : game.initialState(puzzle)))
const solved = ref(Boolean(earlier))
const hints = ref(earlier?.hints ?? session?.hints ?? 0)
const undos = ref(earlier?.undos ?? session?.undos ?? 0)
const reserve = inkReserve[difficulty]
const strokes = (s: unknown) => game.strokes(puzzle, s)
const ink = shallowRef<Ink>(session?.ink ?? freshInk(strokes(state.value)))
const drops = computed(() => earlier?.drops ?? dropsOf(ink.value))
const spent = computed(() => inkSpent(hints.value, drops.value))
const dry = computed(() => spent.value >= reserve)
const track = ref(session?.track ?? CLEAN_TRACK)
const history = shallowRef<unknown[]>([])
const stopwatch = useStopwatch(earlier?.ms ?? session?.ms ?? 0)
if (earlier) stopwatch.stop()

const outcome = ref<WinOutcome | null>(null)
/** Ranks and emblems this run earned. */
const news = ref<string[]>([])
const showWin = ref(false)
const showRules = ref(!earlier && !settings.value.seenRules.includes(game.id))
const boardWrap = ref<HTMLElement>()
const finale = shallowRef<{ from: Element; hold?: number }>()

const fraction = computed(() => (solved.value ? 1 : game.progress(puzzle, state.value)))
const accent = { '--a': game.accent[0], '--b': game.accent[1] }
const isMac = /Mac|iPhone|iPad/.test(navigator.userAgent)

/** For a daily that was solved on another device. Hints lead there from any board. */
function solution() {
  let board = game.initialState(puzzle)
  for (let next: unknown = board; next !== null && !game.isSolved(puzzle, board); next = game.hint(puzzle, board)) board = next
  return board
}

function persist() {
  if (!isDaily) return
  saveSession(game.id, day, {
    state: state.value,
    ms: stopwatch.elapsed.value,
    hints: hints.value,
    undos: undos.value,
    ink: ink.value,
    track: track.value,
  })
}

function commit(next: unknown) {
  state.value = next
  persist()
  if (!solved.value && game.isSolved(puzzle, next)) win()
}

/** A change the player made on the board. Undo, hints and clearing go straight to `commit`, they aren't strokes of the player. */
function play(next: unknown) {
  ink.value = draw(ink.value, strokes(state.value), strokes(next))
  commit(next)
}

function checkpoint() {
  ink.value = { ...ink.value, slip: null }
  history.value = [...history.value, state.value]
}

function undo() {
  const previous = history.value.at(-1)
  if (solved.value || previous === undefined) return
  history.value = history.value.slice(0, -1)
  undos.value++
  feedback.back()
  ink.value = goBack(ink.value)
  commit(previous)
}

function hint() {
  if (solved.value) return
  const next = game.hint(puzzle, state.value)
  if (next === null) return
  checkpoint()
  hints.value++
  track.value = mark(track.value, fraction.value, 'h')
  feedback.hint()
  ink.value = drawHint(ink.value, strokes(state.value), strokes(next))
  commit(next)
}

function reset() {
  if (solved.value) return
  checkpoint()
  feedback.back()
  ink.value = goBack(ink.value)
  commit(game.initialState(puzzle))
}

const earnedFeats = () => journey.feats.value.filter(({ have, need }) => have >= need).map(({ key }) => key)

/** Boards light up in a wave first; the chord and confetti land as it finishes. */
function win() {
  solved.value = true
  stopwatch.stop()
  setTimeout(() => {
    feedback.win()
    celebrate(finale.value?.from ?? boardWrap.value, { x: 0.5, y: 0.5 }, [...game.accent, '#ffffff', '#ff9f1c'])
    setTimeout(() => (showWin.value = true), finale.value?.hold ?? 1100)
  }, WAVE_MS)
  const run = {
    ms: Math.round(stopwatch.elapsed.value),
    hints: hints.value,
    undos: undos.value,
    drops: drops.value,
    track: track.value,
    ...(isDaily && late && { late }),
  }
  const [wasFull, earned, { level }] = [journey.isFull(day), earnedFeats(), journey.mastery(entry.id)]
  outcome.value = progress.recordWin(game.id, difficulty, run, isDaily ? day : null)
  if (isDaily) {
    outbox.submit(entry.id, day, { ...run, state: state.value })
    if (!wasFull && journey.isFull(day)) journey.finished.value = day
    const mastery = journey.mastery(entry.id)
    news.value = [
      ...(mastery.level > level
        ? [t('win.rankReached', { game: t(`games.${game.id}.name`), rank: t(`mastery.ranks.${mastery.rank!}`) })]
        : []),
      ...earnedFeats()
        .filter((feat) => !earned.includes(feat))
        .map((feat) => t('win.emblemEarned', { name: t(`feats.${feat}.name`) })),
    ]
  }
  persist()
}

/** Replaces the history entry, so a back gesture leaves training instead of replaying old puzzles. */
function newPuzzle(level: Difficulty = difficulty) {
  settings.value.trainDifficulty = level
  void router.replace({ name: 'play', params: { gameId: game.id, mode: 'train' }, query: { seed: randomSeed(), level } })
}

const trainLevel = computed({ get: () => difficulty, set: (level: Difficulty) => newPuzzle(level) })

watch(drops, () => (track.value = mark(track.value, fraction.value, 'd')), { flush: 'sync' })

watch(showRules, (open) => {
  if (!open && !settings.value.seenRules.includes(game.id)) settings.value.seenRules = [...settings.value.seenRules, game.id]
})

onKeyStroke(['z', 'Z'], (e) => {
  if (!(e.metaKey || e.ctrlKey)) return
  e.preventDefault()
  undo()
})
onKeyStroke(['h', 'H'], (e) => !e.metaKey && !e.ctrlKey && hint())
onKeyStroke(['n', 'N'], (e) => !isDaily && !e.metaKey && !e.ctrlKey && newPuzzle())

tuneTo(entry.id)
const visibility = useDocumentVisibility()
const musicOn = computed(() => settings.value.sound && settings.value.music && !solved.value && visibility.value === 'visible')
watch(musicOn, (on, _, onCleanup) => on && onCleanup(startMusic(() => fraction.value)), { immediate: true })

useEventListener('pagehide', persist)
onBeforeUnmount(persist)
onMounted(() => boardWrap.value?.querySelector<HTMLElement>('[tabindex]')?.focus({ preventScroll: true }))

const winProps = computed(() => ({
  ms: earlier?.ms ?? stopwatch.elapsed.value,
  hints: hints.value,
  drops: drops.value,
  dry: dry.value,
  track: earlier ? earlier.track : track.value,
  streak: outcome.value?.streak ?? progress.streak(game.id).count,
  personalBest: outcome.value?.personalBest ?? false,
  earnedFreeze: outcome.value?.earnedFreeze ?? false,
}))
</script>

<template>
  <div
    class="flex h-dvh flex-col overflow-y-auto px-[max(1rem,calc(50%-15rem))] pt-[env(safe-area-inset-top)] pb-[max(1rem,env(safe-area-inset-bottom))]"
    :style="accent"
  >
    <div data-shot="play-top" class="shrink-0 pb-3 sm:pb-4">
      <header class="flex items-center gap-2 py-3 sm:py-4">
        <Button as-child variant="ghost" size="icon" :aria-label="t(isDaily && late ? 'day.back' : 'play.back')">
          <RouterLink :to="isDaily && late ? { name: 'day', params: { day } } : '/'"><ChevronLeftIcon class="size-6!" /></RouterLink>
        </Button>
        <div class="min-w-0 flex-1">
          <h1 class="truncate font-display text-xl leading-tight font-bold">{{ t(`games.${game.id}.name`) }}</h1>
          <p class="truncate text-sm text-muted">
            {{ isDaily ? t('mode.daily', { n: puzzleNumber(day) }) : t('mode.train') }} · {{ t(`difficulty.${difficulty}`) }}
          </p>
        </div>
        <span
          class="px-2 font-display text-xl font-bold tabular-nums transition-colors duration-500"
          :class="solved && 'text-(--a)'"
          role="timer"
          :aria-label="t('play.timer')"
        >
          {{ formatTime(stopwatch.elapsed.value) }}
        </span>
        <Button variant="ghost" size="icon" :aria-label="t('play.howToPlay')" @click="showRules = true">
          <QuestionMarkCircleIcon />
        </Button>
        <AppControls class="hidden sm:flex" />
      </header>

      <div v-if="!isDaily" class="mb-3 flex items-center justify-between gap-2 sm:mb-4">
        <ToggleGroup v-model="trainLevel">
          <ToggleGroupItem v-for="level in difficulties" :key="level" :value="level">{{ t(`difficulty.${level}`) }}</ToggleGroupItem>
        </ToggleGroup>
        <Button variant="ghost" size="sm" @click="newPuzzle()">
          <ArrowsRightLeftIcon />
          <span class="hidden sm:inline">{{ t('play.newPuzzle') }}</span>
        </Button>
      </div>

      <div
        class="h-1 rounded-full bg-raised"
        role="progressbar"
        :aria-label="t('play.progress')"
        :aria-valuenow="Math.round(fraction * 100)"
        aria-valuemin="0"
        aria-valuemax="100"
      >
        <div
          class="relative h-full rounded-full bg-(--a) transition-[width] duration-500 ease-[cubic-bezier(0.3,1.5,0.6,1)]"
          :style="{ width: `${fraction * 100}%` }"
        >
          <span
            v-if="fraction"
            :key="fraction"
            class="absolute top-1/2 right-0 h-2 w-10 max-w-full -translate-y-1/2 animate-cool rounded-full bg-linear-to-r from-transparent to-white shadow-[6px_0_14px_var(--a)]"
          />
        </div>
      </div>
      <InkGauge class="mt-3" :reserve="reserve" :spent="spent" :flawless="!spent" :solved="solved" />
    </div>

    <div ref="boardWrap" class="mt-2 flex min-h-64 flex-1 flex-col items-center justify-center [container-type:size]">
      <component
        :is="game.board"
        :puzzle="puzzle"
        :state="state"
        :solved="solved"
        :dry="dry"
        @update:state="play"
        @checkpoint="checkpoint"
        @spill="ink = spill(ink)"
        @finale="(from: Element, hold?: number) => (finale = { from, hold })"
      />
    </div>

    <div v-if="earlier" class="mt-4 flex shrink-0 items-center justify-between gap-3 rounded-2xl bg-surface p-4 ring-1 ring-line">
      <p class="font-semibold">{{ t(late ? 'play.solvedBannerPast' : 'play.solvedBanner', { game: t(`games.${game.id}.name`) }) }}</p>
      <Button variant="accent" size="sm" @click="showWin = true">{{ t('play.seeResult') }}</Button>
    </div>

    <div
      v-else
      data-shot="play-controls"
      class="mt-4 flex shrink-0 divide-x divide-line overflow-hidden rounded-xl bg-surface ring-1 ring-line"
    >
      <Button variant="ghost" class="group/tool relative flex-1 rounded-none text-fg" :disabled="solved || !history.length" @click="undo">
        <ArrowUturnLeftIcon class="transition duration-400 ease-[cubic-bezier(0.34,1.8,0.64,1)] group-active/tool:-rotate-45" />
        {{ t('play.undo') }}
        <HapticSwitch />
      </Button>
      <Button variant="ghost" class="group/tool relative flex-1 rounded-none text-fg" :disabled="solved" @click="reset">
        <ArrowPathIcon class="transition duration-400 ease-[cubic-bezier(0.34,1.8,0.64,1)] group-active/tool:-rotate-180" />
        {{ t('play.reset') }}
        <HapticSwitch />
      </Button>
      <Button variant="ghost" class="group/tool relative flex-1 rounded-none text-fg" :disabled="solved" @click="hint">
        <LightBulbIcon
          class="transition duration-400 ease-[cubic-bezier(0.34,1.8,0.64,1)] group-active/tool:scale-125 group-active/tool:text-flame"
        />
        {{ t('play.hint') }}
        <span v-if="hints" class="text-muted tabular-nums">{{ hints }}</span>
        <HapticSwitch />
      </Button>
    </div>

    <p class="mt-4 hidden shrink-0 text-center text-xs text-muted sm:block">
      {{ t('play.shortcuts', { undo: isMac ? '⌘Z' : 'Ctrl+Z', hint: 'H' }) }}
    </p>

    <RulesDialog v-model:open="showRules" :game="entry" />
    <WinDialog
      v-model:open="showWin"
      :game="entry"
      :mode="mode"
      :day="day"
      :late="late"
      :news="news"
      :difficulty="difficulty"
      :seed="seed"
      v-bind="winProps"
      @next="newPuzzle()"
    />
  </div>
</template>
