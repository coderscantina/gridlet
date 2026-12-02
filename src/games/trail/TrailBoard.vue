<script setup lang="ts">
import { computed, onBeforeUnmount, ref, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import HapticSwitch from '@/components/HapticSwitch.vue'
import { feedback, WAVE_MS } from '@/core/feedback'
import { useHeat } from '@/core/heat'
import { advance, mix, pointOnGrid, samples, shade, type Track } from '@/core/gridPointer'
import { burst } from '@/core/particles'
import type { BoardEmits, BoardProps } from '@/core/types'
import type { Point } from '@/lib/curve'
import { colOf, rowOf } from '@/lib/grid'
import { animate, prefersCalm } from '@/lib/motion'
import { adjacency, type TrailPuzzle } from './generator'
import { expectedAfter, finish, follow, steer } from './routing'
import TrailFlame from './TrailFlame.vue'
import type { TrailState } from '.'

const props = defineProps<BoardProps<TrailPuzzle, TrailState>>()
const emit = defineEmits<BoardEmits<TrailState>>()
const { t } = useI18n()

/** Spacing between cells when a routed move draws in, in ms. Sound and animation share it. */
const STEP_MS = 26
const BURST = Array.from({ length: 8 }, (_, k) => ({ dx: Math.cos((k * Math.PI) / 4) * 0.7, dy: Math.sin((k * Math.PI) / 4) * 0.7 }))

const CHALK = shade('var(--color-fg)', 'var(--color-ink)', 0.2)
const CHALK_DUST = ['#e4e1db', '#9c9993']
const EMBERS = ['#ffd166', '#ff9a3c', '#e8552e', '#8c2a1c']

const root = ref<HTMLElement>()
const hit = ref<HTMLElement>()
const flame = useTemplateRef('flame')
const dragging = ref(false)
const pointer = ref<Point | null>(null)
const shaking = ref(false)
const blockedCell = ref<number | null>(null)
/** Index of the first segment of the latest multi-cell move; later segments draw in one after another. */
const batchStart = ref(Infinity)

const size = computed(() => props.puzzle.size)
const cells = computed(() => Array.from({ length: size.value ** 2 }, (_, i) => i))
const adj = computed(() => adjacency(props.puzzle))
const last = computed(() => Math.max(...props.puzzle.numbers))
const path = computed(() => props.state.path)
const head = computed(() => path.value.at(-1))
const order = computed(() => new Map(path.value.map((cell, i) => [cell, i])))
const nextNumber = computed(() => expectedAfter(props.puzzle, path.value))
const startCell = computed(() => props.puzzle.numbers.indexOf(1))

const x = (cell: number) => colOf(cell, size.value) + 0.5
const y = (cell: number) => rowOf(cell, size.value) + 0.5
const colorAt = (i: number) => (props.dry ? CHALK : mix('var(--a)', 'var(--b)', i / Math.max(1, size.value ** 2 - 1)))
const strokeAt = (i: number) => (props.dry ? 'url(#chalk)' : colorAt(i))
/** Per-segment spacing of the win wave, so it finishes as the shell's chord lands. */
const waveStep = computed(() => Math.min(STEP_MS, 700 / Math.max(1, path.value.length)))
/** Delay for segment `i` (or path cell `i + 1`) so a routed move draws in order. */
const delayOf = (i: number) => (i >= batchStart.value ? (i - batchStart.value) * STEP_MS : 0)

const segments = computed(() =>
  path.value.slice(1).map((to, i) => ({ key: `${path.value[i]}-${to}`, from: path.value[i]!, to, color: strokeAt(i) })),
)

const checkpoints = computed(() =>
  cells.value
    .filter((c) => props.puzzle.numbers[c])
    .map((cell) => {
      const n = props.puzzle.numbers[cell]!
      const index = order.value.get(cell)
      return { cell, n, index, visited: index !== undefined, color: index === undefined ? undefined : colorAt(index) }
    }),
)

const walls = computed(() =>
  props.puzzle.walls.map(([a, b]) => {
    const horizontal = rowOf(a, size.value) === rowOf(b, size.value)
    const mx = (x(a) + x(b)) / 2
    const my = (y(a) + y(b)) / 2
    return horizontal ? { x1: mx, y1: my - 0.5, x2: mx, y2: my + 0.5 } : { x1: mx - 0.5, y1: my, x2: mx + 0.5, y2: my }
  }),
)

const canEnter = (from: number, to: number) => {
  if (!adj.value[from]!.includes(to) || order.value.has(to)) return false
  const num = props.puzzle.numbers[to]!
  return !num || num === nextNumber.value
}

/**
 * The line's tip between cells. It stretches toward the pointer along the dominant axis when that
 * neighbour is open, and barely gives when it isn't, so the line feels attached to the finger.
 */
const tip = computed<Point | null>(() => {
  if (head.value === undefined) return null
  const from = { x: x(head.value), y: y(head.value) }
  if (!dragging.value || !pointer.value || props.solved) return from
  const dx = pointer.value.x - from.x
  const dy = pointer.value.y - from.y
  const horizontal = Math.abs(dx) >= Math.abs(dy)
  const reach = Math.abs(horizontal ? dx : dy)
  if (reach < 0.04) return from
  const r = rowOf(head.value, size.value) + (horizontal ? 0 : Math.sign(dy))
  const c = colOf(head.value, size.value) + (horizontal ? Math.sign(dx) : 0)
  const inside = r >= 0 && c >= 0 && r < size.value && c < size.value
  const open = inside && canEnter(head.value, r * size.value + c)
  const length = open ? Math.min(reach, 0.85) : Math.min(reach * 0.12, 0.1)
  return horizontal ? { x: from.x + Math.sign(dx) * length, y: from.y } : { x: from.x, y: from.y + Math.sign(dy) * length }
})

const part = (point: Point) => ({ x: point.x / size.value, y: point.y / size.value })

/** Below this the line only draws, above it sparks fly. */
const WARM = 0.22
/** The tip catches fire here, and the flame is at its full size at `BLAZING`. */
const BURNING = 0.42
const BLAZING = 0.85

/** A few embers that come off the flame's point and rise. `rate` is per second, whatever the frame rate. */
function embers(from: Point, rate: number, dt: number) {
  const cell = hit.value!.clientWidth / size.value
  burst(hit.value, part(from), {
    shape: 'drop',
    colors: EMBERS,
    cools: true,
    count: Math.floor(rate * dt + Math.random()),
    size: [cell * 0.07, cell * 0.17],
    life: [350, 800],
    speed: [15, 80],
    angle: -Math.PI / 2,
    spread: 2,
    gravity: -260,
    drag: 0.5,
  })
}

/** Where the tip was in the last frame. */
let burnt: Point | null = null

/** Keeps the tip on fire while the line is hot, also when the finger pauses for a moment. */
const heat = useHeat((now, dt) => {
  root.value?.style.setProperty('--heat', now.toFixed(3))
  const to = tip.value
  // The win has its own flame.
  if (!now || !to || props.solved || props.dry) {
    burnt = null
    if (!props.solved) flame.value?.douse()
    return
  }
  const moved = burnt ? Math.hypot(to.x - burnt.x, to.y - burnt.y) : 0
  burnt = to
  const fury = Math.min(1, Math.max(0, (now - BURNING) / (BLAZING - BURNING)))
  const point = flame.value?.burn([...path.value.map((cell) => ({ x: x(cell), y: y(cell) })), to], fury, moved, dt)
  if (point) embers(point, 8 + fury * 18, dt)
})

let stopRun: (() => void) | null = null
onBeforeUnmount(() => stopRun?.())

/** The solved line burns through once, from 1 to the last number, and the flame arrives as the chord lands. */
function burnThrough() {
  if (prefersCalm()) return
  const line = path.value.map((cell) => ({ x: x(cell), y: y(cell) }))
  const cellsPerSecond = (line.length - 1) / (WAVE_MS / 1000)
  let at = 0
  let left = 1
  stopRun?.()
  stopRun = animate((dt) => {
    const before = at
    at = Math.min(line.length - 1, at + cellsPerSecond * dt)
    const i = Math.floor(at)
    const [a, b] = [line[i]!, line[i + 1] ?? line[i]!]
    const head = { x: a.x + (b.x - a.x) * (at - i), y: a.y + (b.y - a.y) * (at - i) }
    if (at === line.length - 1) left = Math.max(0, left - dt / 0.35)
    const point = flame.value?.burn([...line.slice(0, i + 1), head], left, at - before, dt)
    if (point) embers(point, 70, dt)
    if (!left) flame.value?.douse()
    return left > 0
  })
}

/** Sparks off a cell the finger just drew, thrown back against its direction. Chalk only leaves dust. */
function strike(from: number, to: number) {
  const now = heat.add(1)
  if (now < WARM) return
  burst(hit.value, part({ x: x(to), y: y(to) }), {
    ...(props.dry
      ? { shape: 'drop', colors: CHALK_DUST, size: [1.5, 3.5] }
      : { shape: 'spark', colors: now > BURNING ? ['#fff0b8', '#ffbe3d', '#ff7a24'] : ['#ffffff', '--a', '--b'], size: [1.2, 2.6] }),
    count: Math.round(2 + now * 9),
    life: [220, 520],
    speed: [60, 130 + now * 300],
    angle: Math.atan2(y(from) - y(to), x(from) - x(to)),
    spread: 1.9,
    gravity: 500,
    drag: 0.7,
  })
}

/** The fire goes out with a puff of smoke. */
function quench() {
  if (heat.quench() > BURNING && tip.value)
    burst(hit.value, part(tip.value), {
      shape: 'drop',
      colors: ['#55565c', '#3a3b41'],
      count: 10,
      size: [6, 16],
      life: [400, 800],
      speed: [10, 50],
      gravity: -120,
      drag: 0.5,
    })
}

function reject(cell: number) {
  quench()
  blockedCell.value = cell
  shaking.value = false
  requestAnimationFrame(() => (shaking.value = true))
  feedback.error()
  setTimeout(() => blockedCell.value === cell && (blockedCell.value = null), 500)
}

/** True until the current gesture or key press changes something; the first change records an undo point. */
let fresh = false

/** Path emitted but not yet back as a prop, so events in the same tick build on it instead of a stale one. */
let pending: number[] | null = null
watch(path, () => (pending = null))
const livePath = () => pending ?? path.value

/** Applies a new path. Added cells play as a quick rising run, timed with their draw-in. */
function apply(next: number[]) {
  if (fresh) emit('checkpoint')
  fresh = false
  const before = livePath().length
  pending = next
  const added = next.slice(before)
  batchStart.value = added.length > 1 ? Math.max(0, before - 1) : Infinity
  if (next.length < before) {
    feedback.back()
    quench()
  }
  // A cut is a step back, whatever it draws after that.
  else if (before) added.forEach((cell, k) => strike(next[before + k - 1]!, cell))
  added.forEach((cell, k) => {
    const at = (k * STEP_MS) / 1000
    const num = props.puzzle.numbers[cell]!
    if (num) feedback.checkpoint(num, at)
    else feedback.step(before + k, at)
  })
  emit('update:state', { path: next })
}

/** Pressing on an out-of-order checkpoint shakes once per visit, not on every pointer move. */
let rejected: number | null = null
/** The line can't follow the finger; it bumps once, not on every cell the finger moves on. */
let blocked = false

/** Reports why the line can't take `cell`: shakes on an out-of-order checkpoint, bumps on anything else. */
function report(current: number[], cell: number, next: number[] | null) {
  const num = props.puzzle.numbers[cell]!
  const outOfOrder = num > 0 && num !== expectedAfter(props.puzzle, current) && !current.includes(cell)
  if (outOfOrder && rejected !== cell && (!next || next.at(-1) !== cell)) reject(cell)
  rejected = outOfOrder ? cell : null
  const wasBlocked = blocked
  blocked = !next && cell !== current.at(-1)
  if (blocked && !wasBlocked && !outOfOrder) feedback.bump()
}

let track: Track | null = null

function onPointerDown(e: PointerEvent) {
  // A second finger or a right click must not cut the line.
  if (props.solved || !hit.value || !e.isPrimary || e.button !== 0) return
  const point = pointOnGrid(hit.value, e, size.value, size.value)
  hit.value.setPointerCapture(e.pointerId)
  dragging.value = true
  pointer.value = point
  track = { x: point.x, y: point.y, last: point.cell, held: null }
  rejected = null
  blocked = false
  fresh = true
  if (path.value.length) {
    // A press cuts the line back to any of its cells. A drag only goes back along it, see `follow`.
    const at = path.value.indexOf(point.cell)
    const next = at === -1 ? steer(props.puzzle, adj.value, path.value, point.cell, point) : path.value.slice(0, at + 1)
    report(path.value, point.cell, next)
    if (next && next.length !== path.value.length) apply(next)
    return
  }
  if (point.cell === startCell.value) return apply([point.cell])
  dragging.value = false
  reject(startCell.value)
}

/** Walks the cells the finger crossed since the last event, in order, so the line takes the route the player drew. */
function onPointerMove(e: PointerEvent) {
  if (!e.isPrimary || !dragging.value || props.solved || !hit.value || !track || !livePath().length) return
  const el = hit.value
  const start = livePath()
  let current = start
  for (const sample of samples(e)) {
    const point = pointOnGrid(el, sample, size.value, size.value)
    pointer.value = point
    for (const cell of advance(track, point, size.value)) {
      // Running past the last number must not pull the line back off it.
      if (current.length === size.value ** 2) break
      const next = follow(props.puzzle, adj.value, current, cell)
      report(current, cell, next)
      current = next ?? current
    }
  }
  if (current !== start) apply(current)
}

function onPointerUp(e: PointerEvent) {
  if (!e.isPrimary || !dragging.value) return
  // A fast finger often lifts well past the last move event.
  onPointerMove(e)
  const done = finish(props.puzzle, adj.value, livePath())
  if (done) apply(done)
  release(e)
}

function release(e: PointerEvent) {
  if (!e.isPrimary) return
  dragging.value = false
  pointer.value = track = null
}

watch(
  () => props.solved,
  (now, was) => {
    if (!now || was) return
    feedback.solved(path.value.length, waveStep.value / 1000)
    heat.quench()
    emit('finale', hit.value!.querySelector('[data-last]')!)
    burnThrough()
  },
  { flush: 'post' },
)

const arrows: Record<string, [number, number]> = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] }

function onKey(e: KeyboardEvent) {
  if (props.solved) return
  fresh = true
  if (e.key === 'Backspace' && path.value.length) {
    e.preventDefault()
    return apply(path.value.slice(0, -1))
  }
  const dir = arrows[e.key]
  if (!dir) return
  e.preventDefault()
  if (!path.value.length) return apply([startCell.value])
  const from = head.value!
  const r = rowOf(from, size.value) + dir[0]
  const c = colOf(from, size.value) + dir[1]
  if (r < 0 || c < 0 || r >= size.value || c >= size.value) return
  const target = r * size.value + c
  if (target === path.value.at(-2)) return apply(path.value.slice(0, -1))
  if (canEnter(from, target)) return apply([...path.value, target])
  const num = props.puzzle.numbers[target]!
  if (num && !order.value.has(target) && adj.value[from]!.includes(target)) reject(target)
}
</script>

<template>
  <div
    ref="root"
    role="application"
    tabindex="0"
    :aria-label="t('games.trail.board')"
    class="relative w-full max-w-[100cqh] touch-none rounded-[1.75rem] bg-surface p-[3%] ring-1 ring-line transition-shadow duration-700 outline-none select-none focus-visible:ring-2 focus-visible:ring-fg/50"
    :class="[shaking && 'animate-shake', solved && 'shadow-[0_0_60px_-10px_var(--a)]']"
    @keydown="onKey"
    @animationend="shaking = false"
  >
    <div
      ref="hit"
      class="relative aspect-square w-full"
      @pointerdown="onPointerDown"
      @pointermove="onPointerMove"
      @pointerup="onPointerUp"
      @pointercancel="release"
      @lostpointercapture="release"
    >
      <svg :viewBox="`0 0 ${size} ${size}`" class="absolute inset-0 size-full overflow-visible">
        <defs>
          <pattern id="chalk" width="0.13" height="0.13" patternUnits="userSpaceOnUse" patternTransform="rotate(38)">
            <rect width="0.13" height="0.13" :fill="mix(CHALK, 'var(--color-ink)', 0.3)" />
            <rect width="0.13" height="0.075" :fill="CHALK" />
          </pattern>
          <radialGradient id="trail-heat">
            <stop offset="0.2" stop-color="var(--color-flame)" stop-opacity="0.8" />
            <stop offset="1" stop-color="var(--color-flame)" stop-opacity="0" />
          </radialGradient>
        </defs>
        <g>
          <rect
            v-for="cell in cells"
            :key="cell"
            :x="x(cell) - 0.47"
            :y="y(cell) - 0.47"
            width="0.94"
            height="0.94"
            rx="0.16"
            class="transition-[fill,fill-opacity] duration-300"
            :fill="order.has(cell) ? colorAt(order.get(cell)!) : 'var(--color-raised)'"
            :fill-opacity="order.has(cell) ? 0.16 : 0.7"
          />
        </g>
        <circle
          v-for="(cell, i) in path"
          :key="`r${cell}`"
          :cx="x(cell)"
          :cy="y(cell)"
          r="0.48"
          :fill="colorAt(i)"
          class="pointer-events-none animate-ripple"
          :style="{ animationDelay: `${delayOf(i - 1)}ms` }"
          data-anim
        />
        <line v-for="(wall, i) in walls" :key="`w${i}`" v-bind="wall" stroke="var(--color-fg)" stroke-width="0.09" stroke-linecap="round" />
        <g>
          <line
            v-for="(seg, i) in segments"
            :key="seg.key"
            :x1="x(seg.from)"
            :y1="y(seg.from)"
            :x2="x(seg.to)"
            :y2="y(seg.to)"
            :stroke="seg.color"
            stroke-width="0.46"
            stroke-linecap="round"
            stroke-dasharray="1"
            pathLength="1"
            class="animate-draw"
            :style="solved ? { animation: `wave 700ms ease ${i * waveStep}ms both` } : { animationDelay: `${delayOf(i)}ms` }"
            data-anim
          />
          <line
            v-if="tip && head !== undefined && !solved"
            :x1="x(head)"
            :y1="y(head)"
            :x2="tip.x"
            :y2="tip.y"
            :stroke="strokeAt(path.length)"
            stroke-width="0.46"
            stroke-linecap="round"
          />
        </g>
        <circle
          v-if="tip && !solved"
          :cx="tip.x"
          :cy="tip.y"
          r="1.1"
          fill="url(#trail-heat)"
          style="opacity: calc(var(--heat, 0) * 0.45)"
        />
        <TrailFlame ref="flame" />
        <template v-if="tip && !solved">
          <circle
            :cx="tip.x"
            :cy="tip.y"
            r="0.36"
            :fill="colorAt(path.length)"
            opacity="0.35"
            :class="!dragging && 'animate-ping-soft'"
            data-anim
          />
          <circle :cx="tip.x" :cy="tip.y" r="0.26" :fill="colorAt(path.length)" />
          <circle :cx="tip.x" :cy="tip.y" r="0.1" fill="var(--color-fg)" opacity="0.85" />
        </template>
        <g v-for="cp in checkpoints" :key="cp.cell">
          <circle
            v-if="!solved && (cp.n === nextNumber || (!path.length && cp.n === 1))"
            :cx="x(cp.cell)"
            :cy="y(cp.cell)"
            r="0.33"
            fill="none"
            stroke="var(--color-fg)"
            stroke-width="0.05"
            class="animate-ping-soft"
            data-anim
          />
          <circle
            v-if="cp.n === last"
            data-last
            :cx="x(cp.cell)"
            :cy="y(cp.cell)"
            r="0.42"
            fill="none"
            :stroke="cp.color ?? 'var(--color-fg)'"
            stroke-width="0.035"
            stroke-dasharray="0.12 0.08"
          />
          <g v-if="cp.visited && !solved" :key="`${cp.cell}-burst`" class="pointer-events-none">
            <circle
              :cx="x(cp.cell)"
              :cy="y(cp.cell)"
              r="0.5"
              fill="none"
              :stroke="cp.color"
              stroke-width="0.06"
              class="animate-ripple"
              :style="{ animationDelay: `${delayOf(cp.index! - 1)}ms` }"
              data-anim
            />
            <circle
              v-for="(p, k) in BURST"
              :key="k"
              :cx="x(cp.cell)"
              :cy="y(cp.cell)"
              r="0.07"
              :fill="k % 2 ? cp.color : 'var(--color-fg)'"
              class="animate-burst"
              :style="{ '--dx': `${p.dx}px`, '--dy': `${p.dy}px`, animationDelay: `${delayOf(cp.index! - 1)}ms` }"
            />
          </g>
          <g
            :key="`${cp.cell}-${cp.visited}`"
            :class="cp.visited && 'animate-pop'"
            :style="cp.visited ? { animationDelay: `${delayOf(cp.index! - 1)}ms` } : undefined"
            data-anim
          >
            <circle
              :cx="x(cp.cell)"
              :cy="y(cp.cell)"
              r="0.33"
              :fill="blockedCell === cp.cell ? 'var(--color-danger)' : (cp.color ?? 'var(--color-ink)')"
              :stroke="cp.visited ? 'var(--color-ink)' : 'var(--color-fg)'"
              :stroke-width="cp.visited ? 0.04 : 0.05"
              class="transition-[fill] duration-200"
            />
            <text
              :x="x(cp.cell)"
              :y="y(cp.cell)"
              dy="0.13"
              text-anchor="middle"
              font-size="0.36"
              font-weight="800"
              class="font-display"
              :fill="cp.visited ? 'var(--color-ink)' : 'var(--color-fg)'"
            >
              {{ cp.n }}
            </text>
          </g>
        </g>
      </svg>
      <HapticSwitch />
    </div>
  </div>
</template>
