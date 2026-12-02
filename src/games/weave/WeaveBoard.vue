<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import HapticSwitch from '@/components/HapticSwitch.vue'
import { feedback } from '@/core/feedback'
import { cellsAlong, palette, pointOnGrid, samples, type GridPoint } from '@/core/gridPointer'
import type { BoardEmits, BoardProps } from '@/core/types'
import { colOf, rowOf } from '@/lib/grid'
import type { WeavePuzzle } from './generator'
import { match, settle, type WeaveState } from './rules'

const props = defineProps<BoardProps<WeavePuzzle, WeaveState>>()
const emit = defineEmits<BoardEmits<WeaveState>>()
const { t } = useI18n()

const grid = ref<HTMLElement>()
const trace = ref<number[]>([])
const moved = ref(false)
const shaking = ref(false)
const fresh = ref<number | null>(null)
const pointer = ref<{ x: number; y: number } | null>(null)

const rows = computed(() => props.puzzle.rows)
const cols = computed(() => props.puzzle.cols)
const cells = computed(() => props.puzzle.letters.map((_, i) => i))
const letterCells = computed(() => cells.value.filter((c) => props.puzzle.letters[c]))
const blankCells = computed(() => cells.value.filter((c) => !props.puzzle.letters[c]))
const colorOf = (word: number) => palette[(word * 5) % palette.length]!
const x = (cell: number) => colOf(cell, cols.value) + 0.5
const y = (cell: number) => rowOf(cell, cols.value) + 0.5
const points = (path: number[]) => path.map((c) => `${x(c)},${y(c)}`).join(' ')

/** Cells of the word that just landed, with their position, so its letters bounce in reading order. */
const landing = computed(() => {
  const word = props.state.found.find((f) => f.word === fresh.value)
  return new Map(word?.cells.map((cell, k) => [cell, k]))
})

/** The trace's loose end: a short stretch from the last letter toward the finger. */
const tail = computed(() => {
  const end = trace.value.at(-1)
  if (end === undefined || !pointer.value || owner.value.has(trace.value[0]!)) return null
  const dx = pointer.value.x - x(end)
  const dy = pointer.value.y - y(end)
  const length = Math.hypot(dx, dy)
  if (length < 0.05) return null
  const scale = Math.min(length, 0.55) / length
  return { x: x(end) + dx * scale, y: y(end) + dy * scale }
})

function letterStyle(cell: number) {
  if (props.solved) return { animation: `wave 700ms ease ${(rowOf(cell, cols.value) + colOf(cell, cols.value)) * 70}ms both` }
  const k = landing.value.get(cell)
  if (k !== undefined) return { animation: `wave 520ms ease ${k * 55}ms both` }
  if (trace.value.includes(cell)) return { transform: 'scale(1.18)' }
  return undefined
}

const owner = computed(() => {
  const map = new Map<number, number>()
  for (const f of props.state.found) for (const c of f.cells) map.set(c, f.word)
  return map
})

const spelled = computed(() => trace.value.map((c) => props.puzzle.letters[c]).join(''))
const hit = computed(() => (trace.value.length > 1 ? match(props.puzzle, props.state, trace.value) : null))

const slots = computed(() =>
  props.puzzle.words.map((w, i) => {
    const found = props.state.found.some((f) => f.word === i)
    const hinted = props.state.hinted.includes(i)
    return { i, length: w.word.length, letters: [...w.word].map((ch, k) => (found || (hinted && k === 0) ? ch : '')), found }
  }),
)

const hintedStarts = computed(() =>
  props.state.hinted.filter((i) => !props.state.found.some((f) => f.word === i)).map((i) => props.puzzle.words[i]!.cells[0]!),
)

const isBlank = (cell: number) => !props.puzzle.letters[cell]
const isFree = (cell: number) => !isBlank(cell) && !owner.value.has(cell) && !trace.value.includes(cell)

/** Steps the trace one cell: back along itself, or forward onto a free neighbour. Returns false when blocked. */
function stepTo(cell: number): boolean {
  const index = trace.value.indexOf(cell)
  if (index !== -1) {
    if (index < trace.value.length - 1) {
      trace.value = trace.value.slice(0, index + 1)
      feedback.back()
    }
    return true
  }
  const tip = trace.value.at(-1)!
  const touching =
    Math.abs(rowOf(cell, cols.value) - rowOf(tip, cols.value)) + Math.abs(colOf(cell, cols.value) - colOf(tip, cols.value)) === 1
  if (!touching || !isFree(cell)) return false
  trace.value = [...trace.value, cell]
  return true
}

/** Last pointer position the trace has followed, so each move walks the cells crossed since then. */
let followed: GridPoint | null = null
/** The trace is stuck behind the finger; it bumps once, not on every cell the finger moves on. */
let blocked = false

function onPointerDown(e: PointerEvent) {
  if (props.solved || !grid.value) return
  const { cell } = pointOnGrid(grid.value, e, rows.value, cols.value)
  if (isBlank(cell)) return
  grid.value.setPointerCapture(e.pointerId)
  moved.value = false
  pointer.value = followed = pointOnGrid(grid.value, e, rows.value, cols.value)
  trace.value = [cell]
  blocked = false
  if (!owner.value.has(cell)) feedback.step(0)
}

function onPointerMove(e: PointerEvent) {
  if (!trace.value.length || !grid.value || !followed) return
  const el = grid.value
  const before = trace.value.length
  for (const sample of samples(e)) {
    const point = pointOnGrid(el, sample, rows.value, cols.value, 0.2)
    pointer.value = point
    const crossed = cellsAlong(followed, point, cols.value)
    if (!point.settled && crossed.at(-1) === point.cell) crossed.pop()
    if (!crossed.length) continue
    moved.value = true
    followed = point
    if (owner.value.has(trace.value[0]!)) continue
    for (const cell of crossed) {
      const wasBlocked = blocked
      blocked = !stepTo(cell)
      if (blocked && !wasBlocked) feedback.bump()
      if (blocked) break
    }
  }
  const added = trace.value.length - before
  for (let k = 0; k < added; k++) feedback.step(before + k, k * 0.026)
}

function onPointerUp() {
  const path = trace.value
  trace.value = []
  pointer.value = followed = null
  if (!path.length || props.solved) return
  const start = path[0]!
  if (!moved.value && owner.value.has(start)) {
    emit('checkpoint')
    feedback.back()
    emit('update:state', { ...props.state, found: props.state.found.filter((f) => f.word !== owner.value.get(start)) })
    return
  }
  if (path.length < 2) return
  const word = match(props.puzzle, props.state, path)
  if (word === null) {
    if (path.length > 2) {
      emit('spill')
      shaking.value = true
      feedback.error()
    }
    return
  }
  emit('checkpoint')
  fresh.value = word
  feedback.sweep(path.length, 0.055, props.state.found.length * 2)
  emit('update:state', { ...props.state, found: [...props.state.found, { word, cells: settle(props.puzzle, props.state, word, path) }] })
}

watch(
  () => props.solved,
  (now, was) => now && !was && feedback.solved(rows.value + cols.value, 0.07),
)
</script>

<template>
  <div class="flex size-full flex-col gap-3 transition-[filter] duration-700 sm:gap-4" :class="dry && 'saturate-15'">
    <div class="shrink-0 rounded-2xl bg-surface p-3 ring-1 ring-line sm:p-4">
      <p class="text-xs font-semibold text-muted">{{ t('games.weave.theme') }}</p>
      <p class="font-display text-lg font-bold sm:text-xl">{{ puzzle.theme }}</p>
      <ul class="mt-2 flex flex-wrap gap-x-3 gap-y-1.5 sm:mt-3 sm:gap-x-4 sm:gap-y-2">
        <li v-for="slot in slots" :key="slot.i" class="flex gap-0.5" :aria-label="t('games.weave.letters', { n: slot.length })">
          <span
            v-for="(letter, k) in slot.letters"
            :key="k"
            class="grid size-5 place-items-center rounded-md font-display text-xs font-bold transition-all duration-300 sm:size-6 sm:text-sm"
            :class="slot.found ? 'text-ink' : 'bg-raised text-fg ring-1 ring-line'"
            :style="slot.found ? { background: colorOf(slot.i), transitionDelay: `${k * 40}ms` } : undefined"
          >
            {{ letter }}
          </span>
        </li>
      </ul>
    </div>

    <div class="relative flex min-h-0 flex-1 items-center justify-center [container-type:size]">
      <div class="pointer-events-none absolute -top-11 left-1/2 z-10 -translate-x-1/2">
        <Transition
          enter-from-class="opacity-0 translate-y-2"
          leave-to-class="opacity-0"
          enter-active-class="transition duration-150"
          leave-active-class="transition duration-150"
        >
          <span
            v-if="trace.length > 1 && !owner.has(trace[0]!)"
            class="block rounded-xl px-3 py-1 font-display text-lg font-extrabold tracking-[0.2em] shadow-lg transition-colors"
            :class="hit !== null ? 'bg-success text-ink' : 'bg-fg text-ink'"
          >
            {{ spelled }}
          </span>
        </Transition>
      </div>

      <div
        class="w-full rounded-[1.75rem] bg-surface p-[3%] ring-1 ring-line transition-shadow duration-700"
        :class="[shaking && 'animate-shake', solved && 'shadow-[0_0_60px_-10px_var(--a)]']"
        :style="{ maxWidth: `calc(94cqh * ${cols} / ${rows})` }"
        @animationend="shaking = false"
      >
        <div
          ref="grid"
          role="application"
          :aria-label="t('games.weave.board')"
          class="relative w-full touch-none select-none"
          :style="{ aspectRatio: `${cols} / ${rows}` }"
          @pointerdown="onPointerDown"
          @pointermove="onPointerMove"
          @pointerup="onPointerUp"
          @pointercancel="trace = []"
          @lostpointercapture="trace.length && onPointerUp()"
        >
          <svg :viewBox="`0 0 ${cols} ${rows}`" class="absolute inset-0 size-full overflow-visible">
            <defs>
              <pattern id="weave-blank" width="0.16" height="0.16" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
                <rect width="0.16" height="0.16" fill="var(--color-ink)" />
                <line x1="0" y1="0" x2="0" y2="0.16" stroke="var(--color-line)" stroke-width="0.05" />
              </pattern>
            </defs>
            <rect
              v-for="cell in letterCells"
              :key="cell"
              :x="x(cell) - 0.46"
              :y="y(cell) - 0.46"
              width="0.92"
              height="0.92"
              rx="0.18"
              fill="var(--color-raised)"
            />
            <rect
              v-for="cell in blankCells"
              :key="`b${cell}`"
              :x="x(cell) - 0.5"
              :y="y(cell) - 0.5"
              width="1"
              height="1"
              fill="url(#weave-blank)"
            />
            <polyline
              v-for="f in state.found"
              :key="`${f.word}-${f.cells.join('.')}`"
              :points="points(f.cells)"
              fill="none"
              :stroke="colorOf(f.word)"
              stroke-width="0.7"
              stroke-linecap="round"
              stroke-linejoin="round"
              pathLength="1"
              stroke-dasharray="1"
              :class="fresh === f.word ? 'animate-[draw_260ms_ease-out_forwards]' : ''"
            />
            <polyline
              v-if="trace.length && !owner.has(trace[0]!)"
              :points="points(trace)"
              fill="none"
              :stroke="hit !== null ? 'var(--color-success)' : 'var(--color-fg)'"
              stroke-opacity="0.85"
              stroke-width="0.62"
              stroke-linecap="round"
              stroke-linejoin="round"
            />
            <line
              v-if="tail"
              :x1="x(trace.at(-1)!)"
              :y1="y(trace.at(-1)!)"
              :x2="tail.x"
              :y2="tail.y"
              :stroke="hit !== null ? 'var(--color-success)' : 'var(--color-fg)'"
              stroke-opacity="0.5"
              stroke-width="0.36"
              stroke-linecap="round"
            />
            <circle
              v-for="cell in hintedStarts"
              :key="`h${cell}`"
              :cx="x(cell)"
              :cy="y(cell)"
              r="0.4"
              fill="none"
              stroke="var(--b)"
              stroke-width="0.06"
              class="animate-ping-soft"
              data-anim
            />
            <text
              v-for="cell in letterCells"
              :key="`t${cell}`"
              :x="x(cell)"
              :y="y(cell)"
              dy="0.15"
              text-anchor="middle"
              font-size="0.44"
              font-weight="800"
              class="font-display transition-[fill,transform] duration-150"
              :fill="
                owner.has(cell) || trace.includes(cell) ? 'var(--color-ink)' : hintedStarts.includes(cell) ? 'var(--b)' : 'var(--color-fg)'
              "
              :style="letterStyle(cell)"
              data-anim
            >
              {{ puzzle.letters[cell] }}
            </text>
          </svg>
          <HapticSwitch />
        </div>
      </div>
    </div>
  </div>
</template>
