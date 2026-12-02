<script setup lang="ts">
import { useTimeoutFn } from '@vueuse/core'
import { computed, ref, shallowRef, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import HapticSwitch from '@/components/HapticSwitch.vue'
import { feedback } from '@/core/feedback'
import { mix, palette, pointOnGrid, shade } from '@/core/gridPointer'
import { burst } from '@/core/particles'
import type { BoardEmits, BoardProps } from '@/core/types'
import { prefersCalm } from '@/lib/motion'
import { contains, overlaps, type PlotsPuzzle, type Rect, type Shape } from './generator'
import { droplet, type Bulge, type Jelly, type Side } from './jelly'
import JellyPlot from './JellyPlot.vue'
import { clueOf, fits, place, reach, rectBetween, type PlotsState } from './rules'

const props = defineProps<BoardProps<PlotsPuzzle, PlotsState>>()
const emit = defineEmits<BoardEmits<PlotsState>>()
const { t } = useI18n()

const grid = ref<HTMLElement>()
const sketch = useTemplateRef('sketch')
const anchor = ref<number | null>(null)
const current = ref<number | null>(null)
const moved = ref(false)
/** The finger, in cells. */
const finger = shallowRef<{ x: number; y: number } | null>(null)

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

/** Gap between a plot and the edge of its cells. */
const GAP = 0.055
const edgesOf = ({ r, c, h, w }: Rect): Record<Side, number> => ({
  top: r + GAP,
  right: c + w - GAP,
  bottom: r + h - GAP,
  left: c + GAP,
})
const middleOf = ({ r, c, h, w }: Rect) => ({ x: c + w / 2, y: r + h / 2 })
const part = (cells: { x: number; y: number }) => ({ x: cells.x / size.value, y: cells.y / size.value })

function surface({ clue, valid }: View) {
  if (clue === null) return { fill: mix('var(--color-danger)', 'transparent', 0.86), stroke: 'var(--color-danger)' }
  const color = colorOf(clue)
  return valid ? { fill: shade(color, 'var(--color-ink)', 0.18), gloss: true } : { fill: `url(#plots-hatch-${clue})`, stroke: color }
}

/** Preview takes the clue's color once it holds exactly one clue, and glows when it fits. */
function previewSurface({ clue, valid }: View) {
  if (clue === null)
    return { fill: mix('var(--color-fg)', 'transparent', 0.92), stroke: mix('var(--color-fg)', 'transparent', 0.3), dashed: true }
  const color = colorOf(clue)
  return { fill: mix(color, 'transparent', valid ? 0.55 : 0.82), stroke: color, dashed: !valid, glow: valid ? color : undefined }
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

const clampTo = (v: number, max: number) => Math.max(-max, Math.min(max, v))

/** The preview's edges lean towards the finger, so it feels attached between cells, too. */
const lean = computed<Bulge>(() => {
  if (!finger.value || !preview.value || anchor.value === null) return {}
  const { top, right, bottom, left } = edgesOf(preview.value.rect)
  const { x, y } = finger.value
  const start = { x: (anchor.value % size.value) + 0.5, y: Math.floor(anchor.value / size.value) + 0.5 }
  const bend = (gap: number) => clampTo(gap * 0.2, 0.15)
  return {
    ...(x >= start.x ? { right: bend(x - right + 0.45) } : { left: bend(left - x + 0.45) }),
    ...(y >= start.y ? { bottom: bend(y - bottom + 0.45) } : { top: bend(top - y + 0.45) }),
  }
})

/** Where the preview is pushed against a placed plot, that one gives a little. */
function dent(rect: Rect): Bulge | undefined {
  if (!preview.value || !pushing.value.includes(rect)) return undefined
  const mine = edgesOf(rect)
  const other = edgesOf(preview.value.rect)
  const DENT = -0.2
  if (other.right <= mine.left) return { left: DENT }
  if (other.left >= mine.right) return { right: DENT }
  return other.bottom <= mine.top ? { top: DENT } : { bottom: DENT }
}

/** The shape the preview had when it was let go. The plot takes over from there. */
let drawn: { key: string; jelly: Jelly } | null = null
/** Where a plot comes from and goes back to: its clue, or its middle without one. */
function rootOf({ clue, rect }: View) {
  if (clue === null) return middleOf(rect)
  const { cell } = props.puzzle.clues[clue]!
  return { x: (cell % size.value) + 0.5, y: Math.floor(cell / size.value) + 0.5 }
}
/** Plots nobody drew, from hints and undo, ooze out of their clue. */
const originOf = (view: View) => (drawn?.key === view.key ? drawn.jelly : droplet(rootOf(view)))

const shock = shallowRef<{ at: { x: number; y: number }; force: number } | null>(null)

/** A plot that goes is sucked back into its clue. */
function withdraw(el: Element, done: () => void) {
  if (prefersCalm()) return done()
  // One that was pushed away is faded already.
  const { opacity } = getComputedStyle(el)
  el.animate(
    [
      { transform: 'none', opacity },
      { offset: 0.3, transform: 'scale(1.05)', opacity },
      { transform: 'scale(0.1)', opacity: 0 },
    ],
    { duration: 240, easing: 'ease-in' },
  ).onfinish = done
}

function splash(rect: Rect, color: string) {
  const { x, y } = middleOf(rect)
  const corners = [
    { x: rect.c, y: rect.r },
    { x: rect.c + rect.w, y: rect.r },
    { x: rect.c, y: rect.r + rect.h },
    { x: rect.c + rect.w, y: rect.r + rect.h },
  ]
  for (const corner of corners)
    burst(grid.value, part(corner), {
      shape: 'drop',
      colors: [color],
      count: 4,
      size: [3, 8],
      life: [260, 520],
      speed: [60, 190],
      angle: Math.atan2(corner.y - y, corner.x - x),
      spread: 1.3,
      gravity: 420,
      drag: 0.7,
    })
}

function endDrag() {
  push.stop()
  pushing.value = []
  anchor.value = current.value = over = finger.value = null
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
  const { cell, x, y } = pointOnGrid(grid.value, e, size.value, size.value)
  finger.value = { x, y }
  if (cell === over) return
  over = cell
  moved.value = true
  follow()
}

function onPointerUp() {
  const view = preview.value
  const stayed = current.value === anchor.value
  drawn = view && sketch.value ? { key: view.key, jelly: sketch.value.jelly } : null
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
  shock.value = { at: middleOf(rect), force: view.valid ? 3.4 : 1.4 }
  if (!view.valid) return feedback.back()
  feedback.place(view.clue!)
  splash(rect, colorOf(view.clue!))
}

watch(
  () => props.solved,
  (now, was) => {
    if (!now || was) return
    feedback.solved(props.puzzle.clues.length, 0.06)
    const last = props.state.rects.at(-1)!
    const at = middleOf(last)
    emit('finale', grid.value!.querySelector('[data-last]')!)
    shock.value = { at, force: 9 }
    placed.value.forEach(({ rect, clue }) => {
      const to = middleOf(rect)
      setTimeout(() => splash(rect, colorOf(clue!)), 120 + Math.hypot(to.x - at.x, to.y - at.y) * 80)
    })
  },
  { flush: 'post' },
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
      <svg :viewBox="`0 0 ${size} ${size}`" class="pointer-events-none absolute inset-0 size-full overflow-visible" aria-hidden="true">
        <defs>
          <pattern
            v-for="(clue, i) in puzzle.clues"
            :id="`plots-hatch-${i}`"
            :key="clue.cell"
            width="0.24"
            height="0.24"
            patternUnits="userSpaceOnUse"
            patternTransform="rotate(-45)"
          >
            <rect width="0.24" height="0.12" :fill="colorOf(i)" fill-opacity="0.45" />
          </pattern>
          <linearGradient id="plots-gloss" x1="0" y1="0" x2="0" y2="1">
            <stop stop-color="#fff" stop-opacity="0.2" />
            <stop offset="0.5" stop-color="#fff" stop-opacity="0" />
          </linearGradient>
          <linearGradient id="plots-rim" x1="0" y1="0" x2="0" y2="1">
            <stop stop-color="#fff" stop-opacity="0.55" />
            <stop offset="0.35" stop-color="#fff" stop-opacity="0" />
          </linearGradient>
        </defs>
        <TransitionGroup tag="g" :css="false" @leave="withdraw">
          <JellyPlot
            v-for="(view, i) in placed"
            :key="view.key"
            :data-last="i === placed.length - 1 || undefined"
            v-bind="surface(view)"
            :edges="edgesOf(view.rect)"
            :bulge="dent(view.rect)"
            :from="originOf(view)"
            :shock="shock"
            class="transition-opacity"
            :class="yielding.has(view.rect) ? 'opacity-35 duration-[450ms]' : 'duration-150'"
            :style="{ transformOrigin: `${rootOf(view).x}px ${rootOf(view).y}px` }"
          />
        </TransitionGroup>
        <JellyPlot
          v-if="preview && moved"
          ref="sketch"
          v-bind="previewSurface(preview)"
          :edges="edgesOf(preview.rect)"
          :bulge="lean"
          :from="droplet({ x: (anchor! % size) + 0.5, y: Math.floor(anchor! / size) + 0.5 })"
        />
      </svg>
      <div
        v-if="preview && moved"
        class="pointer-events-none absolute z-10 transition-all duration-150 ease-[cubic-bezier(0.2,0.9,0.3,1.15)]"
        :style="box(preview.rect)"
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
