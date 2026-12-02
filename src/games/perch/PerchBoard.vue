<script setup lang="ts">
import { useTimeoutFn } from '@vueuse/core'
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import BirdMark from '@/components/BirdMark.vue'
import HapticSwitch from '@/components/HapticSwitch.vue'
import { feedback } from '@/core/feedback'
import { palette, pointOnGrid, samples, shade } from '@/core/gridPointer'
import { burst } from '@/core/particles'
import type { BoardEmits, BoardProps } from '@/core/types'
import { arrowKeys, colOf, neighbor, rowOf } from '@/lib/grid'
import { outline } from '@/lib/outline'
import type { PerchPuzzle } from './generator'
import { clash, perch, type PerchState } from './rules'

const props = defineProps<BoardProps<PerchPuzzle, PerchState>>()
const emit = defineEmits<BoardEmits<PerchState>>()
const { t } = useI18n()

/** Holding still this long marks a cell, for when dragging is too much for just one. */
const HOLD_MS = 350
/** When a landing bird touches its cell, see the `land` keyframes. */
const TOUCHDOWN_MS = 200
/** Cells a finger moves before a tap becomes a drag. */
const DRAG = 0.3

const grid = ref<HTMLElement>()
const cursor = ref(0)
/** Birds that are in the way of the last tap. */
const scolding = ref<number[]>([])

const size = computed(() => props.puzzle.size)
const cells = computed(() => props.puzzle.areas.map((_, cell) => cell))
const areas = computed(() =>
  props.puzzle.solution.map((_, area) => {
    const own = cells.value.filter((cell) => props.puzzle.areas[cell] === area)
    return {
      path: outline(
        own.map((cell) => [rowOf(cell, size.value), colOf(cell, size.value)]),
        0.035,
        0.2,
      ),
      fill: shade(palette[area]!, 'var(--color-surface)', 0.66),
    }
  }),
)
const clashing = (cell: number) => props.state.birds.filter((bird) => clash(props.puzzle, bird, cell))
/** Cells the birds on the board already rule out. */
const taken = computed(() => new Set(cells.value.filter((cell) => clashing(cell).length)))

const box = (cell: number) => ({
  left: `${(colOf(cell, size.value) / size.value) * 100}%`,
  top: `${(rowOf(cell, size.value) / size.value) * 100}%`,
  width: `${100 / size.value}%`,
  height: `${100 / size.value}%`,
})

const part = (cell: number) => ({ x: (colOf(cell, size.value) + 0.5) / size.value, y: (rowOf(cell, size.value) + 0.5) / size.value })
const feathers = (cell: number, count: number, up: boolean) =>
  burst(grid.value, part(cell), {
    shape: 'feather',
    colors: [palette[props.puzzle.areas[cell]!]!, '#f3f0ea'],
    count,
    size: [2.5, 6],
    life: [700, 1500],
    speed: [40, 210],
    ...(up && { angle: -Math.PI / 2, spread: 1.8 }),
    gravity: 110,
    drag: 0.9,
  })

/** Everyone turns to look at the last bird that came in. It looks at the middle itself. */
const newest = computed(() => props.state.birds.at(-1))
function looksLeft(bird: number) {
  const to = bird === newest.value ? size.value / 2 - 0.5 : colOf(newest.value!, size.value)
  return colOf(bird, size.value) > to
}
/** Cells ruled out by a new bird get their dots one after the other, from the bird outwards. */
const dotDelay = (cell: number) =>
  newest.value === undefined
    ? 0
    : Math.hypot(colOf(cell, size.value) - colOf(newest.value, size.value), rowOf(cell, size.value) - rowOf(newest.value, size.value)) * 45

function toggleBird(cell: number) {
  scolding.value = []
  if (props.state.birds.includes(cell)) {
    emit('checkpoint')
    feedback.back()
    feathers(cell, 7, true)
    emit('update:state', { ...props.state, birds: props.state.birds.filter((bird) => bird !== cell) })
    return
  }
  const inTheWay = clashing(cell)
  if (inTheWay.length) {
    scolding.value = inTheWay
    feedback.bump()
    return
  }
  emit('checkpoint')
  feedback.place(props.state.birds.length)
  emit('update:state', perch(props.puzzle, props.state, cell))
  setTimeout(() => feathers(cell, 9, false), TOUCHDOWN_MS)
}

/** The running gesture. It is a tap until `erase` is set, which starts marking or erasing. */
let press: { cell: number; x: number; y: number; erase: boolean | null } | null = null

/** Crosses cells out, or takes their crosses back. Leaves alone what a bird sits on or already rules out. */
function mark(wanted: Iterable<number>, erase: boolean) {
  const { birds, marks } = props.state
  const changed = [...new Set(wanted)].filter((cell) =>
    erase ? marks.includes(cell) : !marks.includes(cell) && !birds.includes(cell) && !taken.value.has(cell),
  )
  if (!changed.length) return
  feedback.step(erase ? 0 : colOf(changed.at(-1)!, size.value))
  emit('update:state', { ...props.state, marks: erase ? marks.filter((cell) => !changed.includes(cell)) : [...marks, ...changed] })
}

function startMarking() {
  hold.stop()
  if (!press) return
  press.erase = props.state.marks.includes(press.cell)
  emit('checkpoint')
}

const hold = useTimeoutFn(
  () => {
    startMarking()
    if (press) mark([press.cell], press.erase!)
  },
  HOLD_MS,
  { immediate: false },
)

function onPointerDown(e: PointerEvent) {
  if (props.solved || !grid.value) return
  const { cell, x, y } = pointOnGrid(grid.value, e, size.value, size.value)
  grid.value.setPointerCapture(e.pointerId)
  cursor.value = cell
  press = { cell, x, y, erase: null }
  hold.start()
}

function onPointerMove(e: PointerEvent) {
  if (!press || !grid.value) return
  const crossed: number[] = []
  for (const sample of samples(e)) {
    const to = pointOnGrid(grid.value, sample, size.value, size.value)
    const { x, y } = press
    const distance = Math.hypot(to.x - x, to.y - y)
    if (press.erase === null) {
      if (distance < DRAG) continue
      startMarking()
      crossed.push(press.cell)
    }
    // Walks the way in small steps, so a fast drag doesn't skip cells. Grazed corners don't count.
    const steps = Math.ceil(distance / 0.2)
    for (let k = 1; k <= steps; k++) {
      const px = x + ((to.x - x) * k) / steps
      const py = y + ((to.y - y) * k) / steps
      if (Math.hypot((px % 1) - 0.5, (py % 1) - 0.5) < 0.42) crossed.push(Math.floor(py) * size.value + Math.floor(px))
    }
    press.x = to.x
    press.y = to.y
  }
  // In one go: the board only sees its new state after this event.
  if (press.erase !== null) mark(crossed, press.erase)
}

function onPointerUp() {
  const tapped = press?.erase === null ? press.cell : null
  cancel()
  if (tapped !== null && !props.solved) toggleBird(tapped)
}

function cancel() {
  hold.stop()
  press = null
}

function onKey(e: KeyboardEvent) {
  if (props.solved || e.metaKey || e.ctrlKey) return
  const dir = arrowKeys[e.key]
  if (dir) cursor.value = neighbor(size.value, cursor.value, dir) ?? cursor.value
  else if (e.key === 'Enter' || e.key === ' ') toggleBird(cursor.value)
  else if (e.key === 'x' || e.key === 'X') {
    emit('checkpoint')
    mark([cursor.value], props.state.marks.includes(cursor.value))
  } else return
  e.preventDefault()
}

watch(
  () => props.solved,
  (now, was) => {
    if (!now || was) return
    feedback.solved(size.value, 0.07)
    for (const bird of props.state.birds) setTimeout(() => feathers(bird, 12, true), 250 + rowOf(bird, size.value) * 60)
  },
)
</script>

<template>
  <div
    role="application"
    tabindex="0"
    :aria-label="t('games.perch.board')"
    class="group/board relative w-full max-w-[100cqh] touch-none rounded-[1.75rem] bg-surface p-[3%] ring-1 ring-line transition-[box-shadow,filter] duration-700 outline-none select-none focus-visible:ring-2 focus-visible:ring-fg/50"
    :class="[solved && 'shadow-[0_0_60px_-10px_var(--a)]', dry && 'saturate-25']"
    @keydown="onKey"
  >
    <div
      ref="grid"
      class="relative aspect-square w-full cursor-pointer"
      @pointerdown="onPointerDown"
      @pointermove="onPointerMove"
      @pointerup="onPointerUp"
      @pointercancel="cancel"
      @lostpointercapture="cancel"
      @contextmenu.prevent
    >
      <svg :viewBox="`0 0 ${size} ${size}`" class="absolute inset-0 size-full">
        <path v-for="(area, i) in areas" :key="i" :d="area.path" :fill="area.fill" fill-rule="evenodd" />
        <rect
          v-for="cell in cells"
          :key="cell"
          :x="colOf(cell, size) + 0.09"
          :y="rowOf(cell, size) + 0.09"
          width="0.82"
          height="0.82"
          rx="0.15"
          class="fill-fg/6"
        />
        <template v-for="cell in cells" :key="`m${cell}`">
          <path
            v-if="state.marks.includes(cell)"
            data-anim
            class="animate-pop"
            :d="`M${colOf(cell, size) + 0.39} ${rowOf(cell, size) + 0.39}l.22 .22m0 -.22l-.22 .22`"
            stroke="var(--color-fg)"
            stroke-opacity="0.75"
            stroke-width="0.065"
            stroke-linecap="round"
          />
          <circle
            v-else
            :cx="colOf(cell, size) + 0.5"
            :cy="rowOf(cell, size) + 0.5"
            r="0.055"
            class="fill-fg transition-opacity duration-300"
            :class="taken.has(cell) && !state.birds.includes(cell) ? 'opacity-35' : 'opacity-0'"
            :style="{ transitionDelay: `${dotDelay(cell)}ms` }"
          />
        </template>
        <rect
          :x="colOf(cursor, size) + 0.06"
          :y="rowOf(cursor, size) + 0.06"
          width="0.88"
          height="0.88"
          rx="0.18"
          fill="none"
          stroke="var(--color-fg)"
          stroke-width="0.05"
          class="opacity-0 group-focus-visible/board:opacity-100"
        />
      </svg>

      <span
        v-for="bird in state.birds"
        :key="`r${bird}`"
        class="pointer-events-none absolute animate-shockwave rounded-full [animation-delay:200ms] [--reach:1.7]"
        :style="{ ...box(bird), boxShadow: `inset 0 0 0 2px ${palette[puzzle.areas[bird]!]}` }"
      />
      <TransitionGroup
        leave-active-class="transition duration-350 ease-in"
        leave-to-class="-translate-y-[160%] rotate-12 scale-75 opacity-0"
      >
        <div v-for="bird in state.birds" :key="bird" class="pointer-events-none absolute grid place-items-center" :style="box(bird)">
          <div class="size-[82%] animate-land" :style="{ color: palette[puzzle.areas[bird]!] }">
            <div
              class="size-full"
              :class="scolding.includes(bird) && 'animate-shake'"
              :style="{ animation: solved ? `hop 620ms ease ${rowOf(bird, size) * 60}ms both` : undefined }"
              @animationend="scolding = []"
            >
              <BirdMark
                class="size-full drop-shadow-[0_3px_3px_rgb(0_0_0/0.35)] transition-transform delay-150 duration-200"
                :class="looksLeft(bird) && '-scale-x-100'"
              />
            </div>
          </div>
        </div>
      </TransitionGroup>
      <HapticSwitch />
    </div>
  </div>
</template>
