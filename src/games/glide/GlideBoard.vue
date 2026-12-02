<script setup lang="ts">
import { StarIcon } from '@heroicons/vue/24/solid'
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import HapticSwitch from '@/components/HapticSwitch.vue'
import { feedback } from '@/core/feedback'
import { pointOnGrid } from '@/core/gridPointer'
import { burst } from '@/core/particles'
import type { BoardEmits, BoardProps } from '@/core/types'
import { arrowKeys, colOf, neighbor, rowOf, step, type Direction } from '@/lib/grid'
import { prefersCalm } from '@/lib/motion'
import type { GlidePuzzle } from './generator'
import { replay, shortest, slide, type GlideState } from './rules'

const props = defineProps<BoardProps<GlidePuzzle, GlideState>>()
const emit = defineEmits<BoardEmits<GlideState>>()
const { t } = useI18n()

/** Time the puck takes per cell. Sound, stars and trail follow it. */
const CELL_MS = 42
/** Cells a finger moves before it counts as a swipe. */
const SWIPE = 0.35

const board = ref<HTMLElement>()
const grid = ref<HTMLElement>()
const puckEl = ref<HTMLElement>()
const bodyEl = ref<HTMLElement>()
/** Where the finger went down, and the way it points. */
const swipe = ref<{ x: number; y: number; dir: Direction | null } | null>(null)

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

const x = (cell: number) => colOf(cell, size.value)
const y = (cell: number) => rowOf(cell, size.value)
const at = (cell: number) => ({
  left: `${(x(cell) / size.value) * 100}%`,
  top: `${(y(cell) / size.value) * 100}%`,
  width: `${100 / size.value}%`,
  height: `${100 / size.value}%`,
})

const trail = computed(() => {
  if (!lastSlide.value) return null
  const { dir, from, path } = lastSlide.value
  const to = path.at(-1)!
  const flat = dir === 'left' || dir === 'right'
  return {
    style: {
      left: `${((Math.min(x(from), x(to)) + (flat ? 0.5 : 0.28)) / size.value) * 100}%`,
      top: `${((Math.min(y(from), y(to)) + (flat ? 0.28 : 0.5)) / size.value) * 100}%`,
      width: `${((flat ? path.length : 0.44) / size.value) * 100}%`,
      height: `${((flat ? 0.44 : path.length) / size.value) * 100}%`,
      background: `linear-gradient(to ${{ up: 'top', down: 'bottom', left: 'left', right: 'right' }[dir]}, transparent, var(--a))`,
      transformOrigin: { up: 'bottom', down: 'top', left: 'right', right: 'left' }[dir],
      '--from': flat ? '0 1' : '1 0',
      animation: `stretch ${path.length * CELL_MS}ms linear both, settle 900ms ease-out ${path.length * CELL_MS}ms both`,
    },
  }
})

/** Stars wait for the puck to reach them. */
const reached = (star: number) => ((lastSlide.value?.path.indexOf(star) ?? -1) + 1) * CELL_MS

function move(dir: Direction) {
  const path = slide(props.puzzle, run.value.puck, dir)
  if (!path.length || !left.value) {
    feedback.bump()
    nudge(dir)
    return
  }
  const pickups = path.flatMap((cell, i) => (props.puzzle.stars.includes(cell) && !run.value.collected.has(cell) ? [i] : []))
  feedback.slide(path.length, CELL_MS / 1000, pickups, run.value.collected.size)
  emit('checkpoint')
  emit('update:state', { moves: [...props.state.moves, dir] })
}

/** The puck leans into what blocks it. */
function nudge(dir: Direction) {
  const [dr, dc] = step[dir]
  if (!prefersCalm()) bodyEl.value?.animate([{ translate: '0 0' }, { translate: `${dc * 14}% ${dr * 14}%` }, { translate: '0 0' }], 160)
}

const part = (cell: number, dx = 0, dy = 0) => ({ x: (x(cell) + 0.5 + dx) / size.value, y: (y(cell) + 0.5 + dy) / size.value })
const STAR = '#facc15'

/** The puck throws sparks behind it, shatters the stars it passes, and slams into what stops it. A longer run hits harder. */
function kickUp({ dir, path }: { dir: Direction; path: number[] }, fresh: Set<number>) {
  const [dr, dc] = step[dir]
  const back = Math.atan2(-dr, -dc)
  const force = Math.min(1, path.length / 6)
  path.forEach((cell, i) =>
    setTimeout(
      () => {
        burst(grid.value, part(cell, -dc * 0.3, -dr * 0.3), {
          shape: 'spark',
          colors: ['--a', '--b', '#ffffff'],
          count: 2 + Math.round((i / path.length) * 5),
          size: [1.2, 2.6],
          life: [180, 440],
          speed: [60, 280],
          angle: back,
          spread: 1.1,
          drag: 0.8,
        })
        if (fresh.has(cell))
          burst(grid.value, part(cell), {
            shape: 'star',
            colors: [STAR, '#fff3b0'],
            count: 14,
            size: [5, 13],
            life: [400, 900],
            speed: [60, 340],
            gravity: 420,
            drag: 0.7,
          })
      },
      (i + 1) * CELL_MS,
    ),
  )
  setTimeout(() => {
    if (!grid.value) return
    const stop = path.at(-1)!
    for (const side of [-1, 1])
      burst(grid.value, part(stop, dc * 0.45, dr * 0.45), {
        shape: 'drop',
        colors: ['#8b8d96', '#c9cad0', '--a'],
        count: 3 + Math.round(force * 8),
        size: [2, 5],
        life: [260, 600],
        speed: [50, 130 + force * 190],
        angle: back + side * 1.1,
        spread: 0.9,
        drag: 0.85,
      })
    const shift = `${dc * (1.5 + force * 4)}px ${dr * (1.5 + force * 4)}px`
    board.value?.animate([{ translate: '0 0' }, { offset: 0.25, translate: shift }, { translate: '0 0' }], {
      duration: 240,
      easing: 'ease-out',
    })
    const wall = neighbor(size.value, stop, dir)
    if (wall !== null)
      grid.value.querySelector(`[data-cell="${wall}"]`)?.animate(
        [
          { translate: '0 0', filter: 'brightness(1.7)' },
          { offset: 0.2, translate: `${dc * 9}% ${dr * 9}%`, filter: 'brightness(1.5)' },
          { translate: '0 0', filter: 'brightness(1)' },
        ],
        { duration: 380, easing: 'cubic-bezier(0.3, 1.6, 0.5, 1)' },
      )
  }, path.length * CELL_MS)
}

/** Plays a slide from the cell it started on, also when the next swipe comes before the last one has finished. */
watch(
  () => props.state.moves,
  (now, was) => {
    const last = lastSlide.value
    if (prefersCalm() || !puckEl.value) return
    puckEl.value.getAnimations().forEach((animation) => animation.cancel())
    const from = last && now.length === was.length + 1 ? last.from : replay(props.puzzle, was).puck
    const to = run.value.puck
    const forward = last && from === last.from && now.length > was.length
    const ms = forward ? last.path.length * CELL_MS : 180
    const offset = `${(x(from) - x(to)) * 100}% ${(y(from) - y(to)) * 100}%`
    puckEl.value.animate([{ translate: offset }, { translate: '0 0' }], { duration: ms, easing: forward ? 'linear' : 'ease-out' })
    if (!forward) return
    const before = replay(props.puzzle, was).collected
    kickUp(last, new Set(last.path.filter((cell) => props.puzzle.stars.includes(cell) && !before.has(cell))))
    const flat = last.dir === 'left' || last.dir === 'right'
    bodyEl.value?.animate([{ scale: flat ? '0.78 1.14' : '1.14 0.78' }, { scale: '1 1' }], {
      duration: 260,
      delay: ms,
      easing: 'cubic-bezier(0.34, 1.56, 0.64, 1)',
    })
  },
  { flush: 'post' },
)

function onPointerDown(e: PointerEvent) {
  if (props.solved || !grid.value) return
  const point = pointOnGrid(grid.value, e, size.value, size.value)
  grid.value.setPointerCapture(e.pointerId)
  swipe.value = { x: point.x, y: point.y, dir: null }
}

function track(e: PointerEvent) {
  const s = swipe.value
  if (!s || !grid.value) return
  const box = grid.value.getBoundingClientRect()
  // Not clamped to the board: a swipe may start at its edge and leave it.
  const dx = ((e.clientX - box.left) / box.width) * size.value - s.x
  const dy = ((e.clientY - box.top) / box.height) * size.value - s.y
  const far = Math.max(Math.abs(dx), Math.abs(dy)) >= SWIPE
  const dir = !far ? null : Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up'
  if (dir !== s.dir) swipe.value = { ...s, dir }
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
    emit('finale', puckEl.value!)
  },
  { flush: 'post' },
)
/** On a solved board the stars light up again, one after the other as the wave reaches them. */
const relit = (star: number) => props.solved && run.value.collected.has(star)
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
              :data-cell="cell"
              class="size-full rounded-lg"
              :class="
                puzzle.walls.includes(cell)
                  ? 'bg-linear-to-b from-[#62646d] to-[#4a4c54] shadow-[inset_0_1px_0_rgb(255_255_255/0.25),0_4px_10px_-4px_rgb(0_0_0/0.6)]'
                  : 'bg-raised/60'
              "
              :style="{
                animation: solved && !puzzle.walls.includes(cell) ? `wave 800ms ease ${(x(cell) + y(cell)) * 40}ms both` : undefined,
              }"
            />
          </div>

          <div v-if="trail" :key="state.moves.length" class="absolute rounded-full" :style="trail.style" />

          <div v-for="star in puzzle.stars" :key="star" class="absolute grid place-items-center" :style="at(star)">
            <StarIcon
              class="col-start-1 row-start-1 size-[58%] transition duration-300 ease-out"
              :class="
                run.collected.has(star) && !relit(star)
                  ? 'scale-75 text-fg/20'
                  : 'text-[#facc15] drop-shadow-[0_0_8px_rgb(250_204_21/0.45)]'
              "
              :style="{ transitionDelay: `${relit(star) ? 200 + (x(star) + y(star)) * 40 : reached(star)}ms` }"
            />
            <span
              v-if="run.collected.has(star)"
              class="col-start-1 row-start-1 size-full animate-ripple rounded-full bg-[#facc15]"
              :style="{ animationDelay: `${reached(star)}ms` }"
            />
          </div>

          <svg v-if="aim !== null" :viewBox="`0 0 ${size} ${size}`" class="absolute inset-0 size-full overflow-visible" aria-hidden="true">
            <line
              :x1="x(run.puck) + 0.5"
              :y1="y(run.puck) + 0.5"
              :x2="x(aim) + 0.5"
              :y2="y(aim) + 0.5"
              stroke="var(--a)"
              stroke-width="0.08"
              stroke-linecap="round"
              stroke-dasharray="0.001 0.22"
            />
            <circle
              :cx="x(aim) + 0.5"
              :cy="y(aim) + 0.5"
              r="0.34"
              fill="var(--color-ink)"
              fill-opacity="0.9"
              stroke="var(--a)"
              stroke-width="0.06"
              stroke-dasharray="0.13 0.1"
            />
          </svg>

          <div ref="puckEl" class="absolute grid place-items-center" :style="at(run.puck)">
            <div
              ref="bodyEl"
              class="grid size-[80%] place-items-center rounded-full bg-linear-to-br from-(--a) to-(--b) shadow-[0_6px_16px_-4px_var(--b),inset_0_1px_0_rgb(255_255_255/0.4)]"
            >
              <span class="size-[52%] rounded-full shadow-[inset_0_0_0_2.5px_rgb(18_19_22/0.35)]" />
            </div>
          </div>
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
