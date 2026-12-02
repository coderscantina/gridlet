<script setup lang="ts">
import { useTimeoutFn } from '@vueuse/core'
import { computed, ref, shallowRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import HapticSwitch from '@/components/HapticSwitch.vue'
import { feedback } from '@/core/feedback'
import { mix, palette, pointOnGrid, shade } from '@/core/gridPointer'
import type { BoardEmits, BoardProps } from '@/core/types'
import { contains, overlaps, type PlotsPuzzle, type Rect, type Shape } from './generator'
import { clueOf, fits, place, reach, rectBetween, type PlotsState } from './rules'

const props = defineProps<BoardProps<PlotsPuzzle, PlotsState>>()
const emit = defineEmits<BoardEmits<PlotsState>>()
const { t } = useI18n()

const grid = ref<HTMLElement>()
const anchor = ref<number | null>(null)
const current = ref<number | null>(null)
const moved = ref(false)

const size = computed(() => props.puzzle.size)
const cells = computed(() => Array.from({ length: size.value ** 2 }, (_, i) => i))
const colorOf = (clue: number) => palette[clue % palette.length]!

interface View {
  key: string
  rect: Rect
  clue: number | null
  valid: boolean
}

const describe = (rect: Rect): View => {
  const clue = clueOf(props.puzzle, rect)
  return { key: `${rect.r}-${rect.c}-${rect.h}-${rect.w}`, rect, clue, valid: clue !== null && fits(props.puzzle.clues[clue]!, rect) }
}

const placed = computed(() => props.state.rects.map(describe))
const preview = computed(() =>
  anchor.value === null || current.value === null ? null : describe(rectBetween(anchor.value, current.value, size.value)),
)
const claimed = computed(() => new Set(placed.value.filter((v) => v.valid).map((v) => v.clue)))

const box = ({ r, c, h, w }: Rect, gap = 3) => ({
  left: `calc(${(c / size.value) * 100}% + ${gap}px)`,
  top: `calc(${(r / size.value) * 100}% + ${gap}px)`,
  width: `calc(${(w / size.value) * 100}% - ${gap * 2}px)`,
  height: `calc(${(h / size.value) * 100}% - ${gap * 2}px)`,
})

function surface({ clue, valid }: View) {
  if (clue === null)
    return { background: 'color-mix(in oklch, var(--color-danger) 14%, transparent)', boxShadow: 'inset 0 0 0 2px var(--color-danger)' }
  const color = colorOf(clue)
  if (valid)
    return {
      background: shade(color, 'var(--color-ink)', 0.18),
      boxShadow: `0 10px 30px -14px ${color}, inset 0 1px 0 rgb(255 255 255 / 0.25)`,
    }
  return {
    background: `repeating-linear-gradient(135deg, ${mix(color, 'transparent', 0.55)} 0 7px, transparent 7px 14px)`,
    boxShadow: `inset 0 0 0 2px ${color}`,
  }
}

/** Preview takes the clue's color once it holds exactly one clue, and glows when it fits. */
function previewSurface({ clue, valid }: View) {
  if (clue === null)
    return {
      borderColor: 'color-mix(in oklch, var(--color-fg) 70%, transparent)',
      background: 'color-mix(in oklch, var(--color-fg) 8%, transparent)',
    }
  const color = colorOf(clue)
  return {
    borderColor: color,
    background: mix(color, 'transparent', valid ? 0.55 : 0.82),
    boxShadow: valid ? `0 0 28px -6px ${color}` : undefined,
  }
}

const glyph: Record<Shape, { w: number; h: number }> = { square: { w: 8, h: 8 }, wide: { w: 11, h: 6 }, tall: { w: 6, h: 11 } }

/** Where the finger is. `current` stays behind it while a placed rect blocks the way. */
let over: number | null = null
/** Placed rects this drag may replace: the one it started on, and those it pushed through. */
let opened: Rect[] = []
/** Placed rects the finger is pushing against right now. */
const pushing = shallowRef<Rect[]>([])
/** How long to keep pushing before they give way. Also the fade time in the template. */
const PUSH_MS = 450

const push = useTimeoutFn(
  () => {
    opened = [...opened, ...pushing.value]
    feedback.breakThrough()
    follow()
  },
  PUSH_MS,
  { immediate: false },
)

/** Placed rects that fade because the drag replaces them, or will if it keeps pushing. */
const yielding = computed(() => {
  const rect = moved.value && preview.value?.rect
  return new Set(props.state.rects.filter((r) => pushing.value.includes(r) || (rect && overlaps(r, rect))))
})

/** Stretches the rect towards the finger, up to the placed rects that haven't given way yet. */
function follow() {
  if (anchor.value === null || over === null) return
  const wanted = rectBetween(anchor.value, over, size.value)
  const closed = props.state.rects.filter((r) => !opened.includes(r))
  const hit = closed.filter((r) => overlaps(r, wanted))
  if (hit.length !== pushing.value.length || hit.some((r) => !pushing.value.includes(r))) {
    if (hit.some((r) => !pushing.value.includes(r))) feedback.bump()
    pushing.value = hit
    if (hit.length) push.start()
    else push.stop()
  }
  const cell = reach(anchor.value, over, closed, size.value)
  if (cell === current.value) return
  current.value = cell
  const { h, w } = rectBetween(anchor.value, cell, size.value)
  if (!hit.length) feedback.step(h * w - 1)
}

function endDrag() {
  push.stop()
  pushing.value = []
  anchor.value = current.value = over = null
}

function onPointerDown(e: PointerEvent) {
  if (props.solved || !grid.value) return
  const { cell } = pointOnGrid(grid.value, e, size.value, size.value)
  grid.value.setPointerCapture(e.pointerId)
  anchor.value = current.value = over = cell
  opened = props.state.rects.filter((r) => contains(r, cell, size.value))
  moved.value = false
}

function onPointerMove(e: PointerEvent) {
  if (anchor.value === null || !grid.value) return
  const { cell } = pointOnGrid(grid.value, e, size.value, size.value)
  if (cell === over) return
  over = cell
  moved.value = true
  follow()
}

function onPointerUp() {
  const view = preview.value
  const stayed = current.value === anchor.value
  endDrag()
  if (!view || props.solved) return
  const { rect } = view
  if (!moved.value) {
    const hit = props.state.rects.find((r) => contains(r, rect.r * size.value + rect.c, size.value))
    if (!hit) return
    emit('checkpoint')
    feedback.back()
    emit('update:state', { rects: props.state.rects.filter((r) => r !== hit) })
    return
  }
  // Dragged back to the start, or boxed in there. No plot is a single cell.
  if (stayed) return
  emit('checkpoint')
  emit('update:state', place(props.state, rect))
  if (view.valid) feedback.place(view.clue!)
  else feedback.back()
}

watch(
  () => props.solved,
  (now, was) => now && !was && feedback.solved(props.puzzle.clues.length, 0.06),
)
</script>

<template>
  <div
    class="relative w-full max-w-[100cqh] rounded-[1.75rem] bg-surface p-[3%] ring-1 ring-line transition-[box-shadow,filter] duration-700"
    :class="[solved && 'shadow-[0_0_60px_-10px_var(--a)]', dry && 'saturate-15']"
  >
    <div
      ref="grid"
      role="application"
      :aria-label="t('games.plots.board')"
      class="relative aspect-square w-full touch-none select-none"
      @pointerdown="onPointerDown"
      @pointermove="onPointerMove"
      @pointerup="onPointerUp"
      @pointercancel="endDrag"
      @lostpointercapture="endDrag"
    >
      <div
        v-for="cell in cells"
        :key="cell"
        class="absolute rounded-lg bg-raised/70"
        :style="box({ r: Math.floor(cell / size), c: cell % size, h: 1, w: 1 }, 2)"
      />
      <TransitionGroup
        enter-from-class="scale-75 opacity-0"
        leave-to-class="scale-90 opacity-0"
        enter-active-class="transition duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)]"
        leave-active-class="transition duration-150!"
      >
        <div
          v-for="view in placed"
          :key="view.key"
          class="absolute rounded-xl"
          :class="yielding.has(view.rect) && 'opacity-35 transition-opacity duration-[450ms]'"
          :style="{
            ...box(view.rect),
            ...surface(view),
            animation: solved ? `wave 800ms ease ${(view.rect.r + view.rect.c) * 60}ms both` : undefined,
          }"
        />
      </TransitionGroup>
      <div
        v-if="preview && moved"
        class="pointer-events-none absolute z-10 rounded-xl border-2 transition-all duration-150 ease-[cubic-bezier(0.2,0.9,0.3,1.15)]"
        :class="preview.valid ? 'border-solid' : 'border-dashed'"
        :style="{ ...box(preview.rect), ...previewSurface(preview) }"
      >
        <span
          class="absolute -top-3.5 left-1/2 -translate-x-1/2 rounded-lg bg-ink px-2 py-0.5 whitespace-nowrap ring-1 ring-line font-display text-sm font-bold tabular-nums shadow-lg"
        >
          {{ preview.rect.w }}×{{ preview.rect.h }} = {{ preview.rect.w * preview.rect.h }}
        </span>
      </div>
      <div
        v-for="(clue, i) in puzzle.clues"
        :key="`clue-${i}`"
        class="pointer-events-none absolute grid place-items-center"
        :style="box({ r: Math.floor(clue.cell / size), c: clue.cell % size, h: 1, w: 1 }, 0)"
      >
        <div
          :key="`${i}-${claimed.has(i)}`"
          :class="claimed.has(i) && 'animate-pop'"
          class="relative grid size-[64%] place-items-center rounded-full font-display text-[clamp(0.9rem,3.6vw,1.35rem)] font-extrabold transition-colors duration-300"
          :style="
            claimed.has(i)
              ? { background: 'var(--color-ink)', color: colorOf(i) }
              : { background: colorOf(i), color: 'var(--color-ink)', boxShadow: `0 0 0 3px ${mix(colorOf(i), 'transparent', 0.6)}` }
          "
        >
          {{ clue.area }}
          <svg
            v-if="clue.shape"
            class="absolute -right-1 -bottom-1 size-4 rounded-[5px] bg-ink p-0.5"
            viewBox="0 0 12 12"
            aria-hidden="true"
          >
            <rect
              :x="(12 - glyph[clue.shape].w) / 2"
              :y="(12 - glyph[clue.shape].h) / 2"
              :width="glyph[clue.shape].w"
              :height="glyph[clue.shape].h"
              rx="1.5"
              :fill="colorOf(i)"
            />
          </svg>
        </div>
      </div>
      <HapticSwitch />
    </div>
  </div>
</template>
