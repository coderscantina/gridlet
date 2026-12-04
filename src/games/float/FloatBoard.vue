<script setup lang="ts">
import { computed, onBeforeUnmount, ref, shallowRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import HapticSwitch from '@/components/HapticSwitch.vue'
import { feedback, WAVE_MS } from '@/core/feedback'
import { pointOnGrid, shade } from '@/core/gridPointer'
import { burst } from '@/core/particles'
import type { BoardEmits, BoardProps } from '@/core/types'
import { arrowKeys, colOf, neighbor, rowOf } from '@/lib/grid'
import { prefersCalm } from '@/lib/motion'
import { outline } from '@/lib/outline'
import { colorOf, escape, inflation } from './balloon'
import FloatBalloon from './FloatBalloon.vue'
import FloatTray from './FloatTray.vue'
import type { FloatPuzzle } from './generator'
import { allCells, blockers, conflictsIn, digits, EMPTY, isNoted, note, peersOf, put, SIZE, units, unitsOf, type FloatState } from './rules'

const props = defineProps<BoardProps<FloatPuzzle, FloatState>>()
const emit = defineEmits<BoardEmits<FloatState>>()
const { t } = useI18n()

/** Between a cell and its edge. */
const GAP = 0.06

const grid = ref<HTMLElement>()
/** The chosen cell, which the next digit goes to. */
const cursor = ref(Math.max(0, props.state.cells.indexOf(EMPTY)))
const noting = ref(false)
/** The cell under the finger, and where in it the finger is. */
const pressed = shallowRef<{ cell: number; x: number; y: number } | null>(null)
/** Rows, columns and boxes that were just completed, for the light that runs through them. */
const claims = shallowRef<{ key: number; from: number; cells: readonly number[] }[]>([])
/** Givens that were blown up in the finale. */
const blown = shallowRef<ReadonlySet<number>>(new Set())
/** In the finale all balloons fly off, and leave their digits on the board. */
const loose = ref(props.solved)
const gone = ref(props.solved)

const isGiven = (cell: number) => props.puzzle.givens[cell] !== EMPTY
const middleOf = (cell: number) => ({ x: colOf(cell, SIZE) + 0.5, y: rowOf(cell, SIZE) + 0.5 })
const filled = computed(() => allCells.filter((cell) => props.state.cells[cell] !== EMPTY))
/** Digits printed on the board. */
const prints = computed(() => filled.value.filter((cell) => loose.value || isGiven(cell)))
const balloons = computed(() => (gone.value ? [] : filled.value.filter((cell) => !isGiven(cell) || blown.value.has(cell))))
const tintOf = (cell: number) => shade(colorOf(props.state.cells[cell]!), 'var(--color-surface)', 0.76)

const chosen = computed(() => props.state.cells[cursor.value]!)
const peers = computed(() => (props.solved ? [] : peersOf[cursor.value]!))
const twins = computed(() =>
  props.solved || chosen.value === EMPTY
    ? []
    : filled.value.filter((cell) => props.state.cells[cell] === chosen.value && !clashing.value.includes(cell)),
)

/** A note goes away while its digit is in the way, and comes back when that is taken out. */
const notes = computed(() =>
  allCells.flatMap((cell) =>
    props.state.cells[cell] === EMPTY
      ? digits
          .filter((digit) => isNoted(props.state, cell, digit) && !blockers(props.state.cells, cell, digit).length)
          .map((digit) => ({
            key: `${cell}-${digit}`,
            digit,
            x: colOf(cell, SIZE) + 0.24 + ((digit - 1) % 3) * 0.26,
            y: rowOf(cell, SIZE) + (digit > 3 ? 0.79 : 0.42),
          }))
      : [],
  ),
)

const conflicts = computed(() => conflictsIn(props.state.cells))
const clashing = computed(() => [...new Set(conflicts.value.flatMap(({ cells }) => cells))])
const outlineOf = (cells: readonly number[], inset: number, radius: number) =>
  outline(
    cells.map((cell) => [rowOf(cell, SIZE), colOf(cell, SIZE)]),
    inset,
    radius,
  )
/** A line around every row, column and box with a digit too many, so it shows which rule is broken. */
const broken = computed(() =>
  [...new Set(conflicts.value.map(({ unit }) => unit))].map((unit) => ({ key: unit.join(), d: outlineOf(unit, 0.015, 0.2) })),
)
const boxes = units.slice(2 * SIZE).map((box) => outlineOf(box, 0.02, 0.2))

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

const distance = (a: number, b: number) => Math.hypot(colOf(a, SIZE) - colOf(b, SIZE), rowOf(a, SIZE) - rowOf(b, SIZE))
const bodyOf = (cell: number) => grid.value?.querySelector(`[data-body="${cell}"]`)

const HOP = [
  { scale: '1.16 0.82', translate: '0 0.04px', easing: 'ease-out' },
  { offset: 0.4, scale: '0.9 1.12', translate: '0 -0.14px', easing: 'ease-in' },
  { offset: 0.75, scale: '1.07 0.94', translate: '0 0.02px', easing: 'ease-out' },
  { scale: '1 1', translate: '0 0' },
]
const SHIVER = [0, -0.06, 0.055, -0.045, 0.03, 0].map((x) => ({ translate: `${x}px 0` }))
const hop = (cell: number, delay = 0) => !prefersCalm() && bodyOf(cell)?.animate(HOP, { duration: 420, delay })
const shiver = (cell: number) => !prefersCalm() && bodyOf(cell)?.animate(SHIVER, { duration: 340 })

/** A balloon that grows pushes away those around it, harder the more air it takes. They bounce back. */
function shove(from: number) {
  if (prefersCalm()) return
  const { duration } = inflation(props.state.cells[from]!)
  for (const cell of balloons.value) {
    const far = distance(from, cell)
    if (!far || far > 2) continue
    const push = (0.05 + props.state.cells[from]! * 0.018) / far ** 2
    const [x, y] = [((colOf(cell, SIZE) - colOf(from, SIZE)) / far) * push, ((rowOf(cell, SIZE) - rowOf(from, SIZE)) / far) * push]
    bodyOf(cell)?.animate(
      [
        { translate: '0 0', easing: 'ease-out' },
        { offset: 0.45, translate: `${x}px ${y}px` },
        { offset: 0.72, translate: `${-x * 0.35}px ${-y * 0.35}px` },
        { translate: '0 0' },
      ],
      { duration: duration + 260, easing: 'ease-in-out' },
    )
  }
}

/** Is blown up from its knot. */
function enter(el: Element, done: () => void) {
  const digit = props.state.cells[Number(el.getAttribute('data-cell'))]
  if (prefersCalm() || !digit) return done()
  const { frames, duration } = inflation(digit)
  el.animate(frames, { duration, easing: 'ease-out' }).onfinish = done
}
function leave(el: Element, done: () => void) {
  if (prefersCalm() || props.solved) return done()
  // Above the others. Vue doesn't look at its place any more.
  el.parentNode?.append(el)
  el.animate(escape(), { duration: 560, easing: 'linear' }).onfinish = done
}

function refuse(cells: readonly number[]) {
  feedback.bump()
  for (const cell of cells) shiver(cell)
}

function change(cell: number, digit: number) {
  if (isGiven(cell)) return refuse([cell])
  if (digit === props.state.cells[cell]) return
  // One way back for the whole visit, not for every digit tried.
  if (cell !== props.state.last) emit('checkpoint')
  if (digit === EMPTY) feedback.deflate()
  else {
    feedback.place(digit)
    feedback.inflate(digit)
  }
  emit('update:state', put(props.state, cell, digit))
}

function pick(digit: number) {
  const cell = cursor.value
  if (!noting.value) return change(cell, digit === chosen.value ? EMPTY : digit)
  if (chosen.value !== EMPTY) return refuse([cell])
  const inTheWay = blockers(props.state.cells, cell, digit)
  if (inTheWay.length) return refuse(inTheWay)
  emit('checkpoint')
  feedback.step(digit)
  emit('update:state', note(props.state, cell, digit))
}

watch(
  () => props.state.cells,
  (now, before) => {
    const changed = allCells.filter((cell) => now[cell] !== before[cell] && now[cell] !== EMPTY)
    // Undo and clearing bring back more than one, and nothing was achieved by that.
    if (changed.length !== 1) return
    const from = changed[0]!
    if (before[from] !== EMPTY) hop(from)
    shove(from)
    if (props.solved) return
    const clash = conflicts.value.find(({ cells }) => cells.includes(from))
    if (clash) {
      feedback.error()
      for (const cell of clashing.value) shiver(cell)
    }
    const done = unitsOf[from]!.filter(
      (unit) => unit.every((cell) => now[cell] !== EMPTY) && !conflicts.value.some((conflict) => conflict.unit === unit),
    )
    if (!done.length) return
    feedback.sweep(SIZE, 0.05, filled.value.length % 5)
    const key = performance.now()
    claims.value = [...claims.value, ...done.map((cells, i) => ({ key: key + i, from, cells }))]
    for (const cell of new Set(done.flat())) if (cell !== from) hop(cell, 120 + distance(from, cell) * 55)
    later(() => (claims.value = claims.value.filter((claim) => claim.key > key + 2)), 1200)
  },
  { flush: 'post' },
)

function choose(cell: number) {
  if (cell === cursor.value) return
  cursor.value = cell
  feedback.step(rowOf(cell, SIZE) + colOf(cell, SIZE))
}

function press(e: PointerEvent) {
  const { cell, x, y } = pointOnGrid(grid.value!, e, SIZE, SIZE)
  pressed.value = { cell, x: (x % 1) - 0.5, y: (y % 1) - 0.5 }
  choose(cell)
}

function onPointerDown(e: PointerEvent) {
  if (props.solved) return
  grid.value!.setPointerCapture(e.pointerId)
  press(e)
}

/** Balloons give way under the finger, and lean towards it. */
const squeeze = (cell: number) =>
  pressed.value?.cell === cell ? { scale: '1.13 0.86', translate: `${pressed.value.x * 0.16}px ${pressed.value.y * 0.16}px` } : undefined

function onKey(e: KeyboardEvent) {
  if (props.solved || e.metaKey || e.ctrlKey || e.altKey) return
  const dir = arrowKeys[e.key]
  const digit = digits.find((digit) => String(digit) === e.key)
  if (dir) choose(neighbor(SIZE, cursor.value, dir) ?? cursor.value)
  else if (digit) pick(digit)
  else if (e.key === 'Backspace' || e.key === 'Delete') change(cursor.value, EMPTY)
  else if (e.key === ' ') noting.value = !noting.value
  else return
  e.preventDefault()
}

/** Lets go of all balloons, the top ones first. They sway up and out of the window. */
function release() {
  loose.value = true
  const box = grid.value!.getBoundingClientRect()
  const flights = balloons.value.map((cell) => {
    const rise = box.top / (box.width / SIZE) + rowOf(cell, SIZE) + 2
    const sway = (Math.random() < 0.5 ? 1 : -1) * (0.15 + Math.random() * 0.25)
    const at = (share: number, side: number) => ({
      offset: share ** 0.6,
      translate: `${sway * side}px ${-rise * share}px`,
      rotate: `${sway * side * 30}deg`,
    })
    const duration = 1100 + Math.random() * 500
    const delay = rowOf(cell, SIZE) * 70 + Math.random() * 160
    bodyOf(cell)?.animate([at(0, 0), at(0.12, 1), at(0.35, -1), at(0.65, 1), at(1, -1)], { duration, delay, fill: 'both' })
    return duration + delay
  })
  later(() => (gone.value = true), Math.max(...flights))
}

/** The givens are blown up too, in a wave from the last cell, and then nothing holds the balloons down any more. */
watch(
  () => props.solved,
  (now, was) => {
    if (!now || was) return
    pressed.value = null
    feedback.solved(SIZE * 2, 0.055)
    if (prefersCalm()) return
    const from = props.state.last ?? cursor.value
    const body = bodyOf(from)
    if (body) emit('finale', body, 1900)
    const farthest = Math.max(...allCells.map((cell) => distance(from, cell)))
    for (const cell of allCells) {
      const start = 60 + (distance(from, cell) / farthest) * (WAVE_MS - 260)
      if (!isGiven(cell)) {
        hop(cell, start)
        continue
      }
      later(() => {
        blown.value = new Set([...blown.value, cell])
        const { x, y } = middleOf(cell)
        burst(
          grid.value,
          { x: x / SIZE, y: y / SIZE },
          {
            shape: 'spark',
            colors: [colorOf(props.state.cells[cell]!), '#ffffff'],
            count: 4,
            size: [2, 4],
            life: [300, 600],
            speed: [80, 260],
            radius: 14,
            drag: 0.85,
          },
        )
      }, start)
    }
    later(release, WAVE_MS + 150)
  },
  { flush: 'post' },
)
</script>

<template>
  <div
    role="application"
    tabindex="0"
    :aria-label="t('games.float.board')"
    class="group/board flex w-full flex-col items-center gap-3 transition-[filter] duration-700 outline-none select-none"
    :class="dry && 'saturate-25'"
    @keydown="onKey"
  >
    <div
      class="w-full max-w-[calc(100cqh-4.25rem)] rounded-[1.75rem] bg-surface p-[3%] ring-1 ring-line transition-shadow duration-700 group-focus-visible/board:ring-2 group-focus-visible/board:ring-fg/50"
      :class="solved && 'shadow-[0_0_60px_-10px_var(--a)]'"
    >
      <div
        ref="grid"
        class="relative aspect-square w-full cursor-pointer touch-none"
        @pointerdown="onPointerDown"
        @pointermove="pressed && press($event)"
        @pointerup="pressed = null"
        @pointercancel="pressed = null"
        @lostpointercapture="pressed = null"
        @contextmenu.prevent
      >
        <svg :viewBox="`0 0 ${SIZE} ${SIZE}`" class="pointer-events-none absolute inset-0 size-full overflow-visible" aria-hidden="true">
          <path v-for="box in boxes" :key="box" :d="box" stroke-width="0.022" class="fill-ink/60 stroke-fg/22" />
          <rect
            v-for="cell in allCells"
            :key="cell"
            :x="colOf(cell, SIZE) + GAP"
            :y="rowOf(cell, SIZE) + GAP"
            :width="1 - GAP * 2"
            :height="1 - GAP * 2"
            rx="0.16"
            class="fill-raised"
          />
          <g v-for="cell in prints" :key="`p${cell}`">
            <rect
              :x="colOf(cell, SIZE) + GAP"
              :y="rowOf(cell, SIZE) + GAP"
              :width="1 - GAP * 2"
              :height="1 - GAP * 2"
              rx="0.16"
              :fill="tintOf(cell)"
            />
            <g :transform="`translate(${middleOf(cell).x} ${middleOf(cell).y})`">
              <g :data-body="blown.has(cell) ? undefined : cell">
                <FloatBalloon :digit="state.cells[cell]!" :air="0" />
              </g>
            </g>
          </g>
          <rect
            v-for="cell in peers"
            :key="`l${cell}`"
            :x="colOf(cell, SIZE) + GAP"
            :y="rowOf(cell, SIZE) + GAP"
            :width="1 - GAP * 2"
            :height="1 - GAP * 2"
            rx="0.16"
            class="fill-fg/8"
          />
          <rect
            v-for="cell in twins"
            :key="`t${cell}`"
            :x="colOf(cell, SIZE) + GAP"
            :y="rowOf(cell, SIZE) + GAP"
            :width="1 - GAP * 2"
            :height="1 - GAP * 2"
            rx="0.16"
            :fill="colorOf(chosen)"
            fill-opacity="0.22"
            :stroke="colorOf(chosen)"
            stroke-width="0.03"
          />
          <rect
            v-for="cell in clashing"
            :key="`x${cell}`"
            :x="colOf(cell, SIZE) + GAP"
            :y="rowOf(cell, SIZE) + GAP"
            :width="1 - GAP * 2"
            :height="1 - GAP * 2"
            rx="0.16"
            data-anim
            stroke-width="0.05"
            class="animate-pop fill-danger/25 stroke-danger"
          />
          <text
            v-for="{ key, digit, x, y } in notes"
            :key="key"
            :x="x"
            :y="y"
            text-anchor="middle"
            font-size="0.31"
            font-weight="700"
            data-anim
            class="animate-pop font-display"
            :fill="colorOf(digit)"
          >
            {{ digit }}
          </text>
          <template v-for="claim in claims" :key="claim.key">
            <rect
              v-for="cell in claim.cells"
              :key="cell"
              :x="colOf(cell, SIZE) + GAP"
              :y="rowOf(cell, SIZE) + GAP"
              :width="1 - GAP * 2"
              :height="1 - GAP * 2"
              rx="0.2"
              data-anim
              class="animate-claim"
              :fill="colorOf(state.cells[cell] || 1)"
              :style="{ animationDelay: `${120 + distance(claim.from, cell) * 55}ms` }"
            />
          </template>
          <TransitionGroup tag="g" :css="false" @enter="enter" @leave="leave">
            <g
              v-for="cell in balloons"
              :key="cell"
              :data-cell="cell"
              :style="{ transformOrigin: `${middleOf(cell).x}px ${middleOf(cell).y + 0.42}px` }"
            >
              <g :transform="`translate(${middleOf(cell).x} ${middleOf(cell).y})`">
                <g :data-body="cell">
                  <g class="transition-[scale,translate] duration-200 ease-[cubic-bezier(0.34,2.2,0.5,1)]" :style="squeeze(cell)">
                    <FloatBalloon :digit="state.cells[cell]!" :loose="loose" />
                  </g>
                </g>
              </g>
            </g>
          </TransitionGroup>
          <path
            v-for="{ key, d } in broken"
            :key="key"
            :d="d"
            fill="none"
            stroke="var(--color-danger)"
            stroke-width="0.035"
            stroke-dasharray="1.05"
            pathLength="1"
            class="[animation:draw_420ms_ease-out_both]"
          />
          <rect
            v-if="!solved"
            x="0.04"
            y="0.04"
            width="0.92"
            height="0.92"
            rx="0.19"
            fill="none"
            stroke="var(--color-fg)"
            stroke-width="0.05"
            class="transition-[translate] duration-200 ease-[cubic-bezier(0.34,1.5,0.5,1)]"
            :style="{ translate: `${colOf(cursor, SIZE)}px ${rowOf(cursor, SIZE)}px` }"
          />
        </svg>
        <HapticSwitch />
      </div>
    </div>
    <FloatTray v-model:noting="noting" :cells="state.cells" :current="solved ? EMPTY : chosen" :disabled="solved" @pick="pick" />
  </div>
</template>
