<script setup lang="ts">
import { StarIcon } from '@heroicons/vue/24/solid'
import { computed, onBeforeUnmount, ref, shallowRef, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import HapticSwitch from '@/components/HapticSwitch.vue'
import JellyBox from '@/components/JellyBox.vue'
import JellyGloss from '@/components/JellyGloss.vue'
import { feedback, WAVE_MS } from '@/core/feedback'
import { pointOnGrid } from '@/core/gridPointer'
import { burst } from '@/core/particles'
import type { BoardEmits, BoardProps } from '@/core/types'
import type { Point } from '@/lib/curve'
import { arrowKeys, colOf, neighbor, rowOf, step, type Direction } from '@/lib/grid'
import { prefersCalm } from '@/lib/motion'
import type { GlidePuzzle } from './generator'
import { timeAt } from './goo'
import GooPuck from './GooPuck.vue'
import { replay, shortest, slide, type GlideState } from './rules'

const props = defineProps<BoardProps<GlidePuzzle, GlideState>>()
const emit = defineEmits<BoardEmits<GlideState>>()
const { t } = useI18n()

/** Cells a finger moves before it counts as a swipe. */
const SWIPE = 0.35

const board = ref<HTMLElement>()
const grid = ref<HTMLElement>()
const puck = useTemplateRef('puck')
/** Where the finger went down, how far it has come, and the way it points once that is far enough. */
const swipe = ref<{ x: number; y: number; dx: number; dy: number; dir: Direction | null } | null>(null)
/** A wall that was hit gives way for a moment, and the others feel it. */
const dent = shallowRef<{ wall: number; way: Point } | null>(null)
const shock = shallowRef<{ at: Point; force: number } | null>(null)
/** The stars are out again after the win, or because the board was solved before. */
const back = ref(props.solved)

const size = computed(() => props.puzzle.size)
const cells = computed(() => Array.from({ length: size.value ** 2 }, (_, i) => i))
const run = computed(() => replay(props.puzzle, props.state.moves))
const left = computed(() => props.puzzle.limit - props.state.moves.length)
/** Out of moves, or caught somewhere the last stars can't be reached from. */
const stuck = computed(() => !props.solved && (!left.value || !shortest(props.puzzle, run.value.puck, run.value.collected)))

/** The last slide, from the cell it started on. */
const lastSlide = computed(() => {
  const dir = props.state.moves.at(-1)
  if (!dir) return null
  const from = replay(props.puzzle, props.state.moves.slice(0, -1)).puck
  return { dir, from, path: slide(props.puzzle, from, dir) }
})

const aim = computed(() => {
  const dir = swipe.value?.dir
  const to = dir && left.value ? slide(props.puzzle, run.value.puck, dir).at(-1) : undefined
  return to === undefined ? null : to
})

/** Stars on the way the finger points. */
const wanted = computed(() => {
  const dir = swipe.value?.dir
  return new Set(dir && left.value ? slide(props.puzzle, run.value.puck, dir) : [])
})

const x = (cell: number) => colOf(cell, size.value)
const y = (cell: number) => rowOf(cell, size.value)
const at = (cell: number) => ({
  left: `${(x(cell) / size.value) * 100}%`,
  top: `${(y(cell) / size.value) * 100}%`,
  width: `${100 / size.value}%`,
  height: `${100 / size.value}%`,
})

/** The middle of a cell. */
const middle = (cell: number): Point => ({ x: x(cell) + 0.5, y: y(cell) + 0.5 })
const wayOf = (dir: Direction): Point => ({ x: step[dir][1], y: step[dir][0] })
const towards = (dx: number, dy: number): Direction => (Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up')

/** The puck's front follows the finger, less and less. Against a wall it hardly gives. */
const lean = computed<Point>(() => {
  const s = swipe.value
  if (!s || props.solved) return { x: 0, y: 0 }
  const dir = towards(s.dx, s.dy)
  const open = left.value && slide(props.puzzle, run.value.puck, dir).length
  const reach = (open ? 0.5 : 0.12) * (1 - Math.exp(-Math.max(Math.abs(s.dx), Math.abs(s.dy)) / 0.9))
  const way = wayOf(dir)
  return { x: way.x * reach, y: way.y * reach }
})

const wallEdges = (wall: number) => ({ top: y(wall) + 0.06, right: x(wall) + 0.94, bottom: y(wall) + 0.94, left: x(wall) + 0.06 })
/** The side that was hit goes in, the opposite one a little out. */
function bulgeOf(wall: number) {
  if (dent.value?.wall !== wall) return undefined
  const { way } = dent.value
  return way.x > 0
    ? { left: -0.12, right: 0.05 }
    : way.x < 0
      ? { right: -0.12, left: 0.05 }
      : way.y > 0
        ? { top: -0.12, bottom: 0.05 }
        : { bottom: -0.12, top: 0.05 }
}

const timers = new Set<number>()
/** A timeout that ends with the board. */
function later(run: () => void, ms: number) {
  const timer = window.setTimeout(() => {
    timers.delete(timer)
    run()
  }, ms)
  timers.add(timer)
}
onBeforeUnmount(() => timers.forEach(clearTimeout))

/** Seconds from the last swipe until the puck is on its way, see `lead` in `GooPuck`. */
const lead = ref(0)
const arrivals = (path: number[]) => path.map((_, i) => lead.value + timeAt(i + 1))
/** Stars wait for the puck to reach them, in ms. */
const reached = (star: number) => {
  const i = lastSlide.value?.path.indexOf(star) ?? -1
  return i < 0 ? 0 : Math.max(0, arrivals(lastSlide.value!.path)[i]! * 1000 - 85)
}

function move(dir: Direction) {
  const path = slide(props.puzzle, run.value.puck, dir)
  if (!path.length || !left.value) {
    feedback.bump()
    if (!prefersCalm()) puck.value?.nudge(wayOf(dir))
    const wall = neighbor(size.value, run.value.puck, dir)
    if (wall !== null && props.puzzle.walls.includes(wall)) hit(wall, dir, 1.2)
    return
  }
  const pickups = path.flatMap((cell, i) => (props.puzzle.stars.includes(cell) && !run.value.collected.has(cell) ? [i] : []))
  lead.value = puck.value?.lead(middle(run.value.puck), wayOf(dir)) ?? 0
  feedback.slide(arrivals(path), pickups, run.value.collected.size)
  emit('checkpoint')
  emit('update:state', { moves: [...props.state.moves, dir] })
}

const part = (cell: number, dx = 0, dy = 0) => ({ x: (x(cell) + 0.5 + dx) / size.value, y: (y(cell) + 0.5 + dy) / size.value })
const STAR = '#facc15'

/** A wall gives way and swings back. */
function hit(wall: number, dir: Direction, force: number) {
  if (prefersCalm()) return
  dent.value = { wall, way: wayOf(dir) }
  shock.value = { at: middle(wall), force }
  later(() => (dent.value = null), 70)
}

/** The puck passes a cell: goo splashes off it, and a star is swallowed. */
function pass(cell: number, dir: Direction, star: boolean) {
  const [dr, dc] = step[dir]
  burst(grid.value, part(cell, -dc * 0.2, -dr * 0.2), {
    shape: 'drop',
    colors: ['--a', '--b'],
    count: 2,
    size: [2.5, 6],
    life: [220, 480],
    speed: [40, 170],
    angle: Math.atan2(-dr, -dc),
    spread: 1.6,
    drag: 0.8,
  })
  if (!star) return
  puck.value?.gulp()
  burst(grid.value, part(cell), {
    shape: 'star',
    colors: [STAR, '#fff3b0'],
    count: 12,
    size: [5, 12],
    life: [400, 850],
    speed: [60, 300],
    angle: Math.atan2(dr, dc),
    spread: 3.4,
    gravity: 420,
    drag: 0.7,
  })
}

/** It slams into what stops it. A longer run hits harder. */
function slam(stop: number, dir: Direction, length: number) {
  const [dr, dc] = step[dir]
  const force = Math.min(1, length / 6)
  for (const side of [-1, 1])
    burst(grid.value, part(stop, dc * 0.42, dr * 0.42), {
      shape: 'drop',
      colors: ['--a', '--b', '#ffd2c2'],
      count: 3 + Math.round(force * 7),
      size: [3, 5 + force * 5],
      life: [280, 620],
      speed: [60, 150 + force * 240],
      angle: Math.atan2(-dr, -dc) + side * 1.2,
      spread: 0.8,
      gravity: 300,
      drag: 0.8,
    })
  const push = 1.5 + force * 4
  board.value?.animate(
    [
      { translate: '0 0', easing: 'ease-out' },
      { offset: 0.2, translate: `${dc * push}px ${dr * push}px`, easing: 'ease-in-out' },
      { offset: 0.55, translate: `${dc * push * -0.3}px ${dr * push * -0.3}px`, easing: 'ease-in-out' },
      { translate: '0 0' },
    ],
    { duration: 380 },
  )
  const wall = neighbor(size.value, stop, dir)
  if (wall !== null) hit(wall, dir, 1.2 + force * 2.2)
  else shock.value = { at: middle(stop), force: 0.8 + force * 1.6 }
}

/** The puck follows the moves, whoever made them. A hint slides like a swipe. */
watch(
  () => props.state.moves,
  (now, was) => {
    const last = lastSlide.value
    const forward = last && now.length === was.length + 1
    if (!forward || prefersCalm()) {
      puck.value?.recall(middle(run.value.puck))
      return
    }
    const before = replay(props.puzzle, was).collected
    const { path, dir } = last
    puck.value?.launch({
      from: middle(last.from),
      way: wayOf(dir),
      length: path.length,
      onCell: (i) => pass(path[i]!, dir, props.puzzle.stars.includes(path[i]!) && !before.has(path[i]!)),
      onStop: () => {
        slam(path.at(-1)!, dir, path.length)
        if (props.solved) feast()
      },
    })
  },
  { flush: 'post' },
)

const starEl = (star: number) => grid.value?.querySelector<HTMLElement>(`[data-star="${star}"]`)
let solvedAt = 0

/** The stars come back, jump into the puck one after the other until it bursts, and land where they were. */
function feast() {
  const stars = [...run.value.collected]
  back.value = true
  const left = Math.max(260, WAVE_MS - (performance.now() - solvedAt))
  const JUMP = 230
  const gap = stars.length > 1 ? (left - JUMP - 20) / (stars.length - 1) : 0
  const mouth = puck.value!.at()
  const way = (star: number) => ({ x: (mouth.x - middle(star).x) * 100, y: (mouth.y - middle(star).y) * 100 })
  stars.forEach((star, i) => {
    const { x: dx, y: dy } = way(star)
    starEl(star)?.animate(
      [
        { transform: 'scale(0)', easing: 'cubic-bezier(0.3, 1.6, 0.6, 1)' },
        { offset: 0.35, transform: 'translate(0, -18%) scale(1.15)', easing: 'ease-in' },
        { offset: 0.7, transform: `translate(${dx * 0.45}%, ${dy * 0.45 - 45}%) rotate(120deg) scale(0.95)`, easing: 'ease-in' },
        { transform: `translate(${dx}%, ${dy}%) rotate(220deg) scale(0)` },
      ],
      { duration: JUMP, delay: i * gap, fill: 'both' },
    )
    later(
      () => {
        puck.value?.gulp(0.5 / stars.length)
        feedback.plop(i * 2)
      },
      i * gap + JUMP,
    )
  })
  later(() => {
    stars.forEach((star) =>
      starEl(star)
        ?.getAnimations()
        .forEach((jump) => jump.cancel()),
    )
    puck.value?.pop()
    const at = { x: mouth.x / size.value, y: mouth.y / size.value }
    burst(grid.value, at, {
      shape: 'drop',
      colors: ['--a', '--b', '#ffd2c2'],
      count: 34,
      size: [5, 17],
      life: [420, 950],
      speed: [120, 720],
      gravity: 1000,
      drag: 0.75,
    })
    shock.value = { at: mouth, force: 5 }
    stars.forEach((star, i) => {
      const { x: dx, y: dy } = way(star)
      starEl(star)?.animate(
        [
          { transform: `translate(${dx}%, ${dy}%) rotate(-260deg) scale(0.4)`, easing: 'cubic-bezier(0.1, 0.7, 0.4, 1)' },
          { offset: 0.45, transform: `translate(${dx * 0.35}%, ${dy * 0.35 - 70}%) rotate(-70deg) scale(1.5)`, easing: 'ease-in' },
          { offset: 0.75, transform: 'translate(0, 0) scale(1.2, 0.75)', easing: 'ease-out' },
          { offset: 0.88, transform: 'translate(0, -14%) scale(0.95, 1.1)', easing: 'ease-in-out' },
          { transform: 'none' },
        ],
        { duration: 620 + i * 50, fill: 'backwards' },
      )
    })
  }, left)
}

function onPointerDown(e: PointerEvent) {
  if (props.solved || !grid.value) return
  const point = pointOnGrid(grid.value, e, size.value, size.value)
  grid.value.setPointerCapture(e.pointerId)
  swipe.value = { x: point.x, y: point.y, dx: 0, dy: 0, dir: null }
}

function track(e: PointerEvent) {
  const s = swipe.value
  if (!s || !grid.value) return
  const box = grid.value.getBoundingClientRect()
  // Not clamped to the board: a swipe may start at its edge and leave it.
  const dx = ((e.clientX - box.left) / box.width) * size.value - s.x
  const dy = ((e.clientY - box.top) / box.height) * size.value - s.y
  const far = Math.max(Math.abs(dx), Math.abs(dy)) >= SWIPE
  swipe.value = { ...s, dx, dy, dir: far ? towards(dx, dy) : null }
}

function onPointerUp(e: PointerEvent) {
  track(e)
  const dir = swipe.value?.dir
  swipe.value = null
  if (dir && !props.solved) move(dir)
}

function onKey(e: KeyboardEvent) {
  const dir = arrowKeys[e.key]
  if (props.solved || !dir) return
  e.preventDefault()
  move(dir)
}

watch(
  () => props.solved,
  (now, was) => {
    if (!now || was) return
    feedback.solved(10, 0.05)
    solvedAt = performance.now()
    if (prefersCalm()) back.value = true
    emit('finale', grid.value!.querySelector('[data-puck]')!, prefersCalm() ? undefined : 1500)
  },
  // Before the puck can land.
  { flush: 'post' },
)
const gone = (star: number) => run.value.collected.has(star) && !back.value
</script>

<template>
  <div
    role="application"
    tabindex="0"
    :aria-label="t('games.glide.board')"
    class="group/board w-full max-w-[calc(100cqh-2.5rem)] outline-none select-none"
    @keydown="onKey"
  >
    <div class="flex h-10 items-start justify-between gap-3 px-1">
      <p class="font-semibold text-muted" aria-live="polite">
        <i18n-t keypath="games.glide.left" :plural="left" scope="global">
          <template #n>
            <span class="font-display text-xl font-bold text-fg tabular-nums">{{ left }}</span>
          </template>
        </i18n-t>
      </p>
      <div class="flex h-7 items-center gap-1" aria-hidden="true">
        <span
          v-for="i in puzzle.limit"
          :key="i"
          class="h-1.5 w-2.5 rounded-full transition duration-300 ease-[cubic-bezier(0.34,1.8,0.64,1)]"
          :class="i > state.moves.length ? 'bg-(--a)' : 'scale-x-60 scale-y-75 bg-fg/15'"
        />
      </div>
    </div>

    <div
      ref="board"
      class="relative w-full touch-none rounded-[1.75rem] bg-surface p-[3%] ring-1 ring-line transition-[box-shadow,filter] duration-700 group-focus-visible/board:ring-2 group-focus-visible/board:ring-fg/50"
      :class="[solved && 'shadow-[0_0_60px_-10px_var(--a)]', dry && 'saturate-15']"
    >
      <div
        ref="grid"
        class="relative aspect-square w-full"
        @pointerdown="onPointerDown"
        @pointermove="track"
        @pointerup="onPointerUp"
        @pointercancel="swipe = null"
        @lostpointercapture="swipe = null"
      >
        <div class="absolute inset-0 transition-opacity duration-300" :class="stuck && 'opacity-35'">
          <div v-for="cell in cells" :key="cell" class="absolute p-[0.6%]" :style="at(cell)">
            <div
              class="size-full rounded-lg bg-raised/60"
              :style="{
                animation: solved && !puzzle.walls.includes(cell) ? `wave 800ms ease ${(x(cell) + y(cell)) * 40}ms both` : undefined,
              }"
            />
          </div>

          <svg :viewBox="`0 0 ${size} ${size}`" class="absolute inset-0 size-full overflow-visible" aria-hidden="true">
            <JellyGloss />
            <JellyBox
              v-for="wall in puzzle.walls"
              :key="wall"
              :edges="wallEdges(wall)"
              :bulge="bulgeOf(wall)"
              :shock="shock"
              fill="#585a63"
              gloss
            />
          </svg>

          <div v-for="star in puzzle.stars" :key="star" class="absolute grid place-items-center" :style="at(star)">
            <StarIcon
              class="col-start-1 row-start-1 size-[40%] text-fg/20 transition-opacity duration-300"
              :class="!gone(star) && 'opacity-0'"
              :style="{ transitionDelay: gone(star) ? `${reached(star) + 120}ms` : '0ms' }"
            />
            <div :data-star="star" class="col-start-1 row-start-1 grid size-full place-items-center">
              <StarIcon
                class="size-[60%] text-[#facc15] drop-shadow-[0_0_8px_rgb(250_204_21/0.45)] transition-[scale,rotate]"
                :class="
                  gone(star)
                    ? 'scale-0 rotate-90 duration-90 ease-in'
                    : [wanted.has(star) && 'scale-120 -rotate-12', !solved && 'duration-300 ease-[cubic-bezier(0.34,1.9,0.64,1)]']
                "
                :style="{ transitionDelay: gone(star) ? `${reached(star)}ms` : '0ms' }"
              />
            </div>
          </div>

          <svg :viewBox="`0 0 ${size} ${size}`" class="absolute inset-0 size-full overflow-visible" aria-hidden="true">
            <g v-if="aim !== null" :key="`${run.puck}-${aim}`">
              <line
                :x1="x(run.puck) + 0.5"
                :y1="y(run.puck) + 0.5"
                :x2="x(aim) + 0.5"
                :y2="y(aim) + 0.5"
                stroke="var(--a)"
                stroke-width="0.08"
                stroke-linecap="round"
                stroke-dasharray="0.001 0.22"
                class="flow"
              />
              <circle
                data-anim
                class="animate-pop"
                :cx="x(aim) + 0.5"
                :cy="y(aim) + 0.5"
                r="0.34"
                fill="var(--color-ink)"
                fill-opacity="0.9"
                stroke="var(--a)"
                stroke-width="0.06"
                stroke-dasharray="0.13 0.1"
              />
            </g>
            <GooPuck ref="puck" data-puck :start="middle(run.puck)" :lean />
          </svg>
        </div>

        <Transition enter-from-class="translate-y-2 opacity-0" enter-active-class="transition delay-300 duration-300">
          <p
            v-if="stuck"
            class="pointer-events-none absolute inset-x-[10%] top-1/2 z-30 -translate-y-1/2 rounded-xl bg-ink/90 px-4 py-3 text-center text-sm font-semibold text-balance ring-1 ring-line"
          >
            {{ t(left ? 'games.glide.trapped' : 'games.glide.out') }}
          </p>
        </Transition>
        <HapticSwitch />
      </div>
    </div>
  </div>
</template>

<style scoped>
/* One dot further and all over again. */
.flow {
  animation: flow 320ms linear infinite;
}
@keyframes flow {
  to {
    stroke-dashoffset: -0.221;
  }
}
</style>
