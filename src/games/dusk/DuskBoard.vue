<script setup lang="ts">
import { useTimeoutFn } from '@vueuse/core'
import { computed, onBeforeUnmount, ref, shallowRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import HapticSwitch from '@/components/HapticSwitch.vue'
import JellyBox from '@/components/JellyBox.vue'
import { feedback, WAVE_MS } from '@/core/feedback'
import { pointOnGrid, shade } from '@/core/gridPointer'
import { burst } from '@/core/particles'
import type { BoardEmits, BoardProps } from '@/core/types'
import type { Point } from '@/lib/curve'
import { arrowKeys, colOf, neighbor, rowOf } from '@/lib/grid'
import { droplet } from '@/lib/jelly'
import { prefersCalm } from '@/lib/motion'
import { outline } from '@/lib/outline'
import DuskBody from './DuskBody.vue'
import DuskGoo from './DuskGoo.vue'
import type { DuskPuzzle } from './generator'
import { GAP, middleOf } from './melt'
import { conflictsIn, EMPTY, lines, linesOf, MOON, nextKind, opposite, put, SIZE, SUN, type DuskState } from './rules'

const props = defineProps<BoardProps<DuskPuzzle, DuskState>>()
const emit = defineEmits<BoardEmits<DuskState>>()
const { t } = useI18n()

/** By kind. */
const colors = { [SUN]: '#ffcb45', [MOON]: '#b3b1ff' } as Record<number, string>
const skies = { [SUN]: shade('#ff8f3f', 'var(--color-surface)', 0.48), [MOON]: shade('#7370ff', 'var(--color-surface)', 0.5) } as Record<
  number,
  string
>

/** A cell that was just tapped may go on to its next kind. What it breaks shows after this time. */
const DOUBT_MS = 650
/** In the finale every cell is its opposite for this long. */
const TURN_MS = 260

const grid = ref<HTMLElement>()
const cursor = ref(0)
/** The cell under the finger, and where in it the finger is. */
const pressed = shallowRef<{ cell: number; x: number; y: number } | null>(null)
const shock = shallowRef<{ at: Point; force: number } | null>(null)
/** Lines that were just completed, for the light that runs through them. */
const claims = shallowRef<{ key: number; from: number; line: readonly number[] }[]>([])
/** Cells that are their opposite, while the finale runs over the board. */
const turned = shallowRef<ReadonlySet<number>>(new Set())

const cells = props.puzzle.givens.map((_, cell) => cell)
const kinds = computed(() => props.state.cells.map((kind, cell) => (turned.value.has(cell) ? opposite(kind) : kind)))
const filled = computed(() => cells.filter((cell) => props.state.cells[cell] !== EMPTY))
const isGiven = (cell: number) => props.puzzle.givens[cell] !== EMPTY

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

const conflicts = computed(() => conflictsIn(props.puzzle, props.state.cells))
const doubt = useTimeoutFn(() => undefined, DOUBT_MS, { immediate: false })
const shown = computed(() => conflicts.value.filter(({ cells }) => !doubt.isPending.value || !cells.includes(props.state.last!)))
/** A line around the cells that are in each other's way, so it shows which rule they break. */
const lassos = computed(() =>
  shown.value.map(({ cells }) => ({
    key: cells.join(),
    d: outline(
      cells.map((cell) => [rowOf(cell, SIZE), colOf(cell, SIZE)]),
      0.03,
      0.22,
    ),
  })),
)
const broken = computed(() => new Set(shown.value.map(({ sign }) => sign)))
const skyOf = (cell: number) => skies[kinds.value[cell]!]!

/** Built once. A jelly box wakes up whenever its edges are new objects. */
const boxes = cells.map((cell) => {
  const [row, col] = [rowOf(cell, SIZE), colOf(cell, SIZE)]
  return {
    edges: { top: row + GAP, right: col + 1 - GAP, bottom: row + 1 - GAP, left: col + GAP },
    from: droplet(middleOf(cell)),
    style: { transformOrigin: `${middleOf(cell).x}px ${middleOf(cell).y}px` },
  }
})
const distance = (a: number, b: number) => Math.hypot(colOf(a, SIZE) - colOf(b, SIZE), rowOf(a, SIZE) - rowOf(b, SIZE))
const bodyOf = (cell: number) => grid.value?.querySelector(`[data-body="${cell}"]`)

const onMelt = (pairs: number) => props.solved || later(() => feedback.plop(pairs * 4), 110)

const HOP = [
  { scale: '1.2 0.78', translate: '0 0.05px', easing: 'ease-out' },
  { offset: 0.4, scale: '0.88 1.14', translate: '0 -0.11px', easing: 'ease-in' },
  { offset: 0.75, scale: '1.1 0.9', translate: '0 0.02px', easing: 'ease-out' },
  { scale: '1 1', translate: '0 0' },
]
const SHIVER = [0, -0.06, 0.055, -0.045, 0.03, 0].map((x) => ({ translate: `${x}px 0` }))
const hop = (cell: number, delay: number) => !prefersCalm() && bodyOf(cell)?.animate(HOP, { duration: 380, delay })
const shiver = (cell: number) => !prefersCalm() && bodyOf(cell)?.animate(SHIVER, { duration: 340 })

function splash(cell: number, kind: number, count: number) {
  const { x, y } = middleOf(cell)
  burst(
    grid.value,
    { x: x / SIZE, y: y / SIZE },
    {
      shape: 'drop',
      colors: [colors[kind]!],
      count,
      size: [3, 7],
      life: [260, 520],
      speed: [70, 210],
      radius: 12,
      gravity: 420,
      drag: 0.7,
    },
  )
}

function change(cell: number, kind: number) {
  if (isGiven(cell)) {
    feedback.bump()
    shiver(cell)
    shock.value = { at: middleOf(cell), force: 1.6 }
    return
  }
  const was = props.state.cells[cell]!
  if (kind === was) return
  // One way back for the whole visit, not for every tap.
  if (cell !== props.state.last) emit('checkpoint')
  if (kind === EMPTY) {
    feedback.back()
    splash(cell, was, 5)
  } else {
    feedback.place((kind === SUN ? 4 : 0) + colOf(cell, SIZE))
    splash(cell, kind, 7)
  }
  shock.value = { at: middleOf(cell), force: kind === EMPTY ? 1.2 : 3 }
  doubt.start()
  emit('update:state', put(props.state, cell, kind))
}

/** Grows out of its middle. */
function enter(el: Element, done: () => void) {
  if (prefersCalm()) return done()
  el.animate(
    [
      { scale: 0, rotate: '-70deg' },
      { offset: 0.5, scale: 1.22, rotate: '8deg' },
      { offset: 0.78, scale: 0.93 },
      { scale: 1, rotate: '0deg' },
    ],
    {
      duration: 420,
      easing: 'ease-out',
    },
  ).onfinish = done
}
/** Is sucked back into it. */
function leave(el: Element, done: () => void) {
  if (prefersCalm()) return done()
  el.animate([{ scale: 1 }, { offset: 0.3, scale: 1.08 }, { scale: 0, opacity: 0.4 }], { duration: 200, easing: 'ease-in' }).onfinish = done
}

const isDone = (line: readonly number[], board: readonly number[]) =>
  line.every((cell) => board[cell] !== EMPTY) && !conflicts.value.some(({ cells }) => cells.every((cell) => line.includes(cell)))

watch(
  () => props.state.cells,
  (now, before) => {
    if (props.solved) return
    const changed = cells.filter((cell) => now[cell] !== before[cell] && now[cell] !== EMPTY)
    // Undo and clearing bring back more than one, and nothing was achieved by that.
    if (changed.length !== 1) return
    const from = changed[0]!
    const done = linesOf(from)
      .map((i) => lines[i]!)
      .filter((line) => isDone(line, now))
    if (!done.length) return
    feedback.sweep(SIZE, 0.05, filled.value.length % 5)
    const key = performance.now()
    claims.value = [...claims.value, ...done.map((line, i) => ({ key: key + i, from, line }))]
    for (const cell of new Set(done.flat())) hop(cell, 60 + distance(from, cell) * 55)
    later(() => (claims.value = claims.value.filter((claim) => claim.key > key + 1)), 1100)
  },
)

watch(shown, (now, before) => {
  const known = new Set(before.map(({ cells }) => cells.join()))
  const fresh = now.filter(({ cells }) => !known.has(cells.join()))
  if (!fresh.length) return
  feedback.error()
  for (const cell of new Set(fresh.flatMap(({ cells }) => cells))) shiver(cell)
})

const at = (e: PointerEvent) => {
  const { cell, x, y } = pointOnGrid(grid.value!, e, SIZE, SIZE)
  return { cell, x: (x % 1) - 0.5, y: (y % 1) - 0.5 }
}

function onPointerDown(e: PointerEvent) {
  if (props.solved || !grid.value) return
  grid.value.setPointerCapture(e.pointerId)
  pressed.value = at(e)
  cursor.value = pressed.value.cell
}

/** A finger that leaves the cell has changed its mind. */
function onPointerMove(e: PointerEvent) {
  if (!pressed.value) return
  const point = at(e)
  pressed.value = point.cell === pressed.value.cell ? point : null
}

function onPointerUp() {
  const cell = pressed.value?.cell
  pressed.value = null
  if (cell !== undefined && !props.solved) change(cell, nextKind(props.state.cells[cell]!))
}

/** Goo gives way under the finger, and leans towards it. */
const squeeze = (cell: number) =>
  pressed.value?.cell === cell && !isGiven(cell)
    ? { scale: '1.14 0.86', translate: `${pressed.value.x * 0.2}px ${pressed.value.y * 0.2}px` }
    : undefined

function onKey(e: KeyboardEvent) {
  if (props.solved || e.metaKey || e.ctrlKey) return
  const dir = arrowKeys[e.key]
  if (dir) cursor.value = neighbor(SIZE, cursor.value, dir) ?? cursor.value
  else if (e.key === 'Enter' || e.key === ' ') change(cursor.value, nextKind(props.state.cells[cursor.value]!))
  else if (e.key === 'Backspace' || e.key === 'Delete') change(cursor.value, EMPTY)
  else return
  e.preventDefault()
}

function turn(cell: number, back: boolean) {
  const next = new Set(turned.value)
  if (back) next.delete(cell)
  else next.add(cell)
  turned.value = next
}

/** A night and a day run over the board: every cell becomes its opposite and back, and all of it melts anew. */
watch(
  () => props.solved,
  (now, was) => {
    if (!now || was) return
    pressed.value = null
    feedback.solved(SIZE * 2, 0.055)
    if (prefersCalm()) return
    const from = props.state.last ?? 0
    const body = bodyOf(from)
    if (body) emit('finale', body, 1300)
    shock.value = { at: middleOf(from), force: 7 }
    const farthest = Math.max(...cells.map((cell) => distance(from, cell)))
    for (const cell of cells) {
      const start = 90 + (distance(from, cell) / farthest) * (WAVE_MS - 90)
      later(() => {
        turn(cell, false)
        const { x, y } = middleOf(cell)
        burst(
          grid.value,
          { x: x / SIZE, y: y / SIZE },
          {
            shape: props.state.cells[cell] === SUN ? 'star' : 'spark',
            colors: [colors[props.state.cells[cell]!]!, '#ffffff'],
            count: 3,
            size: [2, 5],
            life: [350, 750],
            speed: [60, 240],
            drag: 0.85,
          },
        )
      }, start)
      later(() => turn(cell, true), start + TURN_MS)
      hop(cell, start + TURN_MS)
    }
  },
  { flush: 'post' },
)
</script>

<template>
  <div
    role="application"
    tabindex="0"
    :aria-label="t('games.dusk.board')"
    class="group/board relative w-full max-w-[100cqh] touch-none rounded-[1.75rem] bg-surface p-[3%] ring-1 ring-line transition-[box-shadow,filter] duration-700 outline-none select-none focus-visible:ring-2 focus-visible:ring-fg/50"
    :class="[solved && 'shadow-[0_0_60px_-10px_var(--a)]', dry && 'saturate-25']"
    :style="{ '--sun': colors[SUN], '--moon': colors[MOON] }"
    @keydown="onKey"
  >
    <div
      ref="grid"
      class="relative aspect-square w-full cursor-pointer"
      @pointerdown="onPointerDown"
      @pointermove="onPointerMove"
      @pointerup="onPointerUp"
      @pointercancel="pressed = null"
      @lostpointercapture="pressed = null"
      @contextmenu.prevent
    >
      <svg :viewBox="`0 0 ${SIZE} ${SIZE}`" class="absolute inset-0 size-full overflow-visible" aria-hidden="true">
        <rect
          v-for="cell in cells"
          :key="cell"
          :x="colOf(cell, SIZE) + GAP"
          :y="rowOf(cell, SIZE) + GAP"
          :width="1 - GAP * 2"
          :height="1 - GAP * 2"
          rx="0.16"
          data-anim
          class="transition-[scale,fill] duration-150"
          :class="pressed?.cell === cell ? 'scale-90 fill-fg/16' : 'fill-raised/70'"
        />
        <g class="[&_path]:transition-[fill] [&_path]:duration-200 [&_path]:ease-out">
          <TransitionGroup tag="g" :css="false" @leave="leave">
            <JellyBox v-for="cell in filled" :key="cell" v-bind="boxes[cell]!" :shock="shock" :give="0.11" :fill="skyOf(cell)" />
          </TransitionGroup>
          <DuskGoo :kinds="kinds" :skies="skies" @melt="onMelt" />
        </g>
        <template v-for="claim in claims" :key="claim.key">
          <rect
            v-for="cell in claim.line"
            :key="cell"
            :x="colOf(cell, SIZE) + GAP"
            :y="rowOf(cell, SIZE) + GAP"
            :width="1 - GAP * 2"
            :height="1 - GAP * 2"
            rx="0.2"
            data-anim
            class="animate-claim"
            :fill="colors[state.cells[cell]!]"
            :style="{ animationDelay: `${60 + distance(claim.from, cell) * 55}ms` }"
          />
        </template>
        <TransitionGroup tag="g" :css="false" @enter="enter" @leave="leave">
          <g v-for="cell in filled" :key="cell" :style="boxes[cell]!.style">
            <g :transform="`translate(${middleOf(cell).x} ${middleOf(cell).y})`">
              <rect
                v-if="isGiven(cell)"
                x="-0.36"
                y="-0.36"
                width="0.72"
                height="0.72"
                rx="0.14"
                fill="none"
                :stroke="colors[kinds[cell]!]"
                stroke-opacity="0.45"
                stroke-width="0.03"
              />
              <g :data-body="cell">
                <g class="transition-[scale,translate] duration-200 ease-[cubic-bezier(0.34,2.2,0.5,1)]" :style="squeeze(cell)">
                  <DuskBody :kind="kinds[cell]!" :sky="skyOf(cell)" />
                </g>
              </g>
            </g>
          </g>
        </TransitionGroup>
        <path
          v-for="lasso in lassos"
          :key="lasso.key"
          :d="lasso.d"
          fill="none"
          stroke="var(--color-danger)"
          stroke-width="0.055"
          stroke-dasharray="1.05"
          pathLength="1"
          class="[animation:draw_380ms_ease-out_both]"
        />
        <g
          v-for="sign in puzzle.signs"
          :key="`${sign.a}-${sign.b}`"
          :transform="`translate(${(middleOf(sign.a).x + middleOf(sign.b).x) / 2} ${(middleOf(sign.a).y + middleOf(sign.b).y) / 2})`"
        >
          <g
            class="transition-[scale] duration-300 ease-[cubic-bezier(0.34,2.4,0.5,1)]"
            :class="broken.has(sign) ? 'scale-125 text-danger' : 'text-fg'"
          >
            <circle r="0.135" fill="var(--color-ink)" />
            <path
              :d="sign.same ? 'M-.055-.032H.055M-.055.032H.055' : 'M-.045-.045 .045 .045M.045-.045-.045 .045'"
              fill="none"
              stroke="currentColor"
              stroke-width="0.034"
              stroke-linecap="round"
            />
          </g>
        </g>
        <rect
          :x="colOf(cursor, SIZE) + 0.03"
          :y="rowOf(cursor, SIZE) + 0.03"
          width="0.94"
          height="0.94"
          rx="0.2"
          fill="none"
          stroke="var(--color-fg)"
          stroke-width="0.04"
          class="opacity-0 group-focus-visible/board:opacity-100"
        />
      </svg>
      <HapticSwitch />
    </div>
  </div>
</template>
