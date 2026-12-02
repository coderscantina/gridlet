<script setup lang="ts">
import { useTimeoutFn } from '@vueuse/core'
import { computed, onBeforeUnmount, ref, shallowRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import HapticSwitch from '@/components/HapticSwitch.vue'
import { feedback, WAVE_MS } from '@/core/feedback'
import { palette, pointOnGrid, samples, shade } from '@/core/gridPointer'
import { burst } from '@/core/particles'
import type { BoardEmits, BoardProps } from '@/core/types'
import { arrowKeys, colOf, neighbor, rowOf } from '@/lib/grid'
import { animate, prefersCalm } from '@/lib/motion'
import { outline } from '@/lib/outline'
import type { PerchPuzzle } from './generator'
import { circle, flyIn, flyOff, type Pose } from './flight'
import PerchBird from './PerchBird.vue'
import { clash, perch, type PerchState } from './rules'

const props = defineProps<BoardProps<PerchPuzzle, PerchState>>()
const emit = defineEmits<BoardEmits<PerchState>>()
const { t } = useI18n()

/** Holding still this long marks a cell, for when dragging is too much for just one. */
const HOLD_MS = 350
/** A bird's way in, its way out, and the flock's lap of honour. */
const IN_MS = 420
const OUT_MS = 560
const LAP_MS = 1500
/** How long birds are upset about a tap on a cell they rule out. */
const SCOLD_MS = 620
/** Cells a finger moves before a tap becomes a drag. */
const DRAG = 0.3

const grid = ref<HTMLElement>()
const cursor = ref(0)
/** The cell under the finger, until the tap turns into something else. */
const pressed = ref<number | null>(null)
/** What the birds look at, in cells. Without it they look at the newest one. */
const watched = shallowRef<{ x: number; y: number } | null>(null)
/** Ground a bird has just taken, for the wave that runs over it. */
const claims = shallowRef<{ key: number; bird: number; cells: number[] }[]>([])
/** The last tap on a cell that is ruled out: who is in the way, and a bird that has to leave again. */
const refusal = shallowRef<{ key: number; cell: number; birds: number[] } | null>(null)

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
      taken: shade(palette[area]!, 'var(--color-surface)', 0.5),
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

const newest = computed(() => props.state.birds.at(-1))
const colorOf = (cell: number) => palette[props.puzzle.areas[cell]!]!
const inhabited = computed(() => new Set(props.state.birds.map((bird) => props.puzzle.areas[bird]!)))
const distance = (a: number, b: number) =>
  Math.hypot(colOf(a, size.value) - colOf(b, size.value), rowOf(a, size.value) - rowOf(b, size.value))
/** What a bird does to the cells around it spreads from there, in ms. */
const spread = (from: number, to: number) => distance(from, to) * 45
/** Ruled out cells get their dots as soon as the bird has landed. */
const dotDelay = (cell: number) => (newest.value === undefined || !taken.value.has(cell) ? 0 : IN_MS + spread(newest.value, cell))

/** Birds look at the finger, or at the last one that came in. That one looks at the middle. */
function gazeOf(bird: number) {
  const middle = { x: size.value / 2, y: size.value / 2 }
  const at = (cell: number) => ({ x: colOf(cell, size.value) + 0.5, y: rowOf(cell, size.value) + 0.5 })
  const own = at(bird)
  const to = watched.value ?? (newest.value === undefined || newest.value === bird ? middle : at(newest.value))
  return { x: to.x - own.x, y: to.y - own.y }
}

const elOf = (bird: number) => grid.value?.querySelector<HTMLElement>(`[data-bird="${bird}"]`)
const bodyOf = (bird: number) => elOf(bird)?.firstElementChild as HTMLElement | null | undefined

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

const SQUASH = [
  { scale: '1.24 0.7', easing: 'ease-out' },
  { offset: 0.4, scale: '0.9 1.14', easing: 'ease-in-out' },
  { offset: 0.72, scale: '1.05 0.95', easing: 'ease-in-out' },
  { scale: '1 1' },
]
const hop = (height: number) => [
  { scale: '1.1 0.86', translate: '0 0', easing: 'ease-out' },
  { offset: 0.45, scale: '0.95 1.07', translate: `0 ${-height}%`, easing: 'ease-in' },
  { offset: 0.8, scale: '1.1 0.88', translate: '0 0' },
  { scale: '1 1', translate: '0 0' },
]

/** Everything that happens when a bird's feet touch the ground. */
function touchdown(bird: number) {
  const i = props.state.birds.indexOf(bird)
  feedback.chirp(i, 0.05)
  feathers(bird, 8, false)
  bodyOf(bird)?.animate(SQUASH, { duration: 420 })
  for (const other of props.state.birds) {
    if (other === bird) continue
    const far = distance(bird, other)
    bodyOf(other)?.animate(hop(Math.max(4, 24 - far * 4)), { duration: 300, delay: spread(bird, other) })
  }
  grid.value
    ?.querySelector(`[data-area="${props.puzzle.areas[bird]}"]`)
    ?.animate([{ scale: 1 }, { offset: 0.25, scale: 0.965 }, { offset: 0.6, scale: 1.012 }, { scale: 1 }], {
      duration: 420,
      easing: 'ease-out',
    })
  const others = props.state.birds.filter((other) => other !== bird)
  const key = performance.now()
  const cells = props.puzzle.areas.flatMap((_, cell) =>
    clash(props.puzzle, bird, cell) && !others.some((other) => clash(props.puzzle, other, cell)) ? [cell] : [],
  )
  claims.value = [...claims.value, { key, bird, cells }]
  later(() => (claims.value = claims.value.filter((claim) => claim.key !== key)), 1200)
}

const frames = (poses: Pose[]) =>
  poses.map(({ x, y, turn, opacity }) => ({ transform: `translate(${x * 100}%, ${y * 100}%) rotate(${turn}rad)`, opacity }))
const birdIn = (el: Element) => Number((el as HTMLElement).dataset.bird)

/** Several birds at once, after an undo or when the board is cleared, don't move as one. */
const ranks = { in: 0, off: 0 }
function rank(way: keyof typeof ranks) {
  if (!ranks[way]) queueMicrotask(() => (ranks[way] = 0))
  return ranks[way]++
}

function enter(el: Element, done: () => void) {
  if (prefersCalm()) return done()
  const bird = birdIn(el)
  const { poses, heading } = flyIn(colOf(bird, size.value), size.value)
  const data = (el as HTMLElement).dataset
  data.flying = heading
  const delay = rank('in') * 60
  if (!delay) feedback.flutter(IN_MS / 1000)
  el.animate(frames(poses), { duration: IN_MS, delay, fill: 'backwards' }).onfinish = () => {
    done()
    // Sent away again before it could land.
    if (!props.state.birds.includes(bird)) return
    delete data.flying
    touchdown(bird)
  }
}

function leave(el: Element, done: () => void) {
  if (prefersCalm()) return done()
  const bird = birdIn(el)
  const { poses, heading } = flyOff(colOf(bird, size.value), size.value)
  const delay = rank('off') * 45
  if (!delay) feedback.flutter(OUT_MS / 1500)
  later(() => {
    ;(el as HTMLElement).dataset.flying = heading
    feathers(bird, 6, true)
  }, delay)
  el.animate(frames(poses), { duration: OUT_MS, delay, fill: 'forwards' }).onfinish = done
}

/** A bird tries to land and is told off by those in the way. */
function refuse(cell: number, birds: number[]) {
  feedback.bump()
  if (prefersCalm()) return
  feedback.squawk(0.06)
  const key = performance.now()
  refusal.value = { key, cell, birds }
  for (const bird of birds) {
    const el = elOf(bird)
    if (!el) continue
    el.dataset.scolding = ''
    bodyOf(bird)?.animate(
      [0, -5, 5, -4, 4, -2, 0].map((x) => ({ translate: `${x}% 0` })),
      { duration: 360 },
    )
  }
  later(() => {
    if (refusal.value?.key === key) refusal.value = null
    for (const bird of birds) if (!refusal.value?.birds.includes(bird)) delete elOf(bird)?.dataset.scolding
  }, SCOLD_MS)
}

/** The bird that isn't welcome comes in, brakes above the cell and leaves on the other side. */
function visit(el: Element, done: () => void) {
  const { cell } = refusal.value!
  const data = (el as HTMLElement).dataset
  const { poses, heading } = flyIn(colOf(cell, size.value), size.value)
  const away = flyOff(colOf(cell, size.value), size.value, heading)
  data.flying = heading
  const close = poses.slice(poses.length >> 1, -2)
  const path = [...close, ...away.poses.map((pose) => ({ ...pose, y: pose.y + close.at(-1)!.y, x: pose.x + close.at(-1)!.x }))]
  el.animate(
    frames(path).map((frame) => ({ ...frame, opacity: Number(frame.opacity) * 0.6 })),
    { duration: SCOLD_MS },
  ).onfinish = done
}

function toggleBird(cell: number) {
  if (props.state.birds.includes(cell)) {
    emit('checkpoint')
    feedback.back()
    emit('update:state', { ...props.state, birds: props.state.birds.filter((bird) => bird !== cell) })
    return
  }
  const inTheWay = clashing(cell)
  if (inTheWay.length) {
    refuse(cell, inTheWay)
    return
  }
  emit('checkpoint')
  feedback.place(props.state.birds.length)
  emit('update:state', perch(props.puzzle, props.state, cell))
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
  pressed.value = null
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
  pressed.value = cell
  watched.value = { x, y }
  hold.start()
}

function onPointerMove(e: PointerEvent) {
  if (!grid.value) return
  if (!props.solved) watched.value = pointOnGrid(grid.value, e, size.value, size.value)
  if (!press) return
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
  press = pressed.value = null
  watched.value = null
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

let stopLap: (() => void) | null = null
onBeforeUnmount(() => stopLap?.())

/** The flock takes off, flies once around the board, and everyone comes back to their own perch. */
function lap() {
  const birds = props.state.birds
  const poseAt = circle(
    birds.map((bird) => ({ x: colOf(bird, size.value) + 0.5, y: rowOf(bird, size.value) + 0.5 })),
    size.value,
  )
  feedback.flutter(LAP_MS / 1000)
  for (const bird of birds) feathers(bird, 7, true)
  let time = 0
  stopLap = animate((dt) => {
    time = Math.min(1, time + (dt * 1000) / LAP_MS)
    poseAt(time).forEach((pose, i) => {
      const el = elOf(birds[i]!)
      if (!el) return
      el.dataset.flying = pose.heading
      el.style.transform = `translate(${pose.x * 100}%, ${pose.y * 100}%) rotate(${pose.turn}rad)`
    })
    if (time < 1) return true
    birds.forEach((bird, i) => {
      const el = elOf(bird)
      if (!el) return
      delete el.dataset.flying
      el.style.transform = ''
      bodyOf(bird)?.animate(SQUASH, { duration: 420 })
      feathers(bird, 4, false)
      if (i % 2) feedback.chirp(i, i * 0.03)
    })
    return false
  })
}

watch(
  () => props.solved,
  (now, was) => {
    if (!now || was) return
    feedback.solved(size.value, 0.07)
    watched.value = null
    if (prefersCalm()) return
    emit('finale', grid.value!, LAP_MS + 450)
    // They sing one after the other. The newest is last, it has to land first.
    const gap = (WAVE_MS - 200) / props.state.birds.length
    props.state.birds.forEach((bird, i) =>
      later(
        () => {
          const el = elOf(bird)
          if (!el) return
          el.dataset.singing = ''
          feedback.chirp(i)
          bodyOf(bird)?.animate(hop(22), { duration: 280 })
          later(() => delete el.dataset.singing, 240)
        },
        60 + i * gap,
      ),
    )
    later(lap, WAVE_MS)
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
      @pointerleave="watched = null"
      @contextmenu.prevent
    >
      <svg :viewBox="`0 0 ${size} ${size}`" class="absolute inset-0 size-full">
        <path
          v-for="(area, i) in areas"
          :key="i"
          :data-area="i"
          data-anim
          :d="area.path"
          fill-rule="evenodd"
          class="transition-[fill] duration-500"
          :style="{ fill: inhabited.has(i) ? area.taken : area.fill, transitionDelay: inhabited.has(i) ? `${IN_MS}ms` : '0ms' }"
        />
        <rect
          v-for="cell in cells"
          :key="cell"
          :x="colOf(cell, size) + 0.09"
          :y="rowOf(cell, size) + 0.09"
          width="0.82"
          height="0.82"
          rx="0.15"
          data-anim
          class="transition-[scale,fill] duration-150"
          :class="pressed === cell ? 'scale-88 fill-fg/16' : 'fill-fg/6'"
        />
        <template v-for="claim in claims" :key="claim.key">
          <rect
            v-for="cell in claim.cells"
            :key="cell"
            :x="colOf(cell, size) + 0.09"
            :y="rowOf(cell, size) + 0.09"
            width="0.82"
            height="0.82"
            rx="0.15"
            data-anim
            class="animate-claim"
            :fill="colorOf(claim.bird)"
            :style="{ animationDelay: `${spread(claim.bird, cell)}ms` }"
          />
        </template>
        <g v-if="refusal" :key="refusal.key" fill="none" stroke-linecap="round">
          <path
            v-if="refusal.birds.some((bird) => puzzle.areas[bird] === puzzle.areas[refusal!.cell])"
            :d="areas[puzzle.areas[refusal.cell]!]!.path"
            :stroke="colorOf(refusal.cell)"
            stroke-width="0.06"
            class="flash"
          />
          <line
            v-for="bird in refusal.birds"
            :key="bird"
            :x1="colOf(bird, size) + 0.5"
            :y1="rowOf(bird, size) + 0.5"
            :x2="colOf(refusal.cell, size) + 0.5"
            :y2="rowOf(refusal.cell, size) + 0.5"
            :stroke="colorOf(bird)"
            stroke-width="0.14"
            stroke-dasharray="1"
            pathLength="1"
            class="warn"
          />
        </g>
        <template v-for="cell in cells" :key="`m${cell}`">
          <g v-if="state.marks.includes(cell)" stroke="var(--color-fg)" stroke-opacity="0.75" stroke-width="0.065" stroke-linecap="round">
            <path
              v-for="(stroke, i) in ['l.22 .22', 'm.22 0l-.22 .22']"
              :key="i"
              :d="`M${colOf(cell, size) + 0.39} ${rowOf(cell, size) + 0.39}${stroke}`"
              pathLength="1"
              stroke-dasharray="1"
              class="animate-draw"
              :style="{ animationDelay: `${i * 90}ms`, animationFillMode: 'both' }"
            />
          </g>
          <circle
            v-else
            :cx="colOf(cell, size) + 0.5"
            :cy="rowOf(cell, size) + 0.5"
            r="0.055"
            data-anim
            class="fill-fg transition-[opacity,scale] duration-300 ease-[cubic-bezier(0.34,2.4,0.64,1)]"
            :class="taken.has(cell) && !state.birds.includes(cell) ? 'opacity-35' : 'scale-0 opacity-0'"
            :style="{ transitionDelay: `${dotDelay(cell)}ms` }"
          />
        </template>
        <circle
          v-if="pressed !== null"
          :key="`p${pressed}`"
          :cx="colOf(pressed, size) + 0.5"
          :cy="rowOf(pressed, size) + 0.5"
          r="0.43"
          fill="none"
          stroke="var(--color-fg)"
          stroke-opacity="0.8"
          stroke-width="0.055"
          stroke-linecap="round"
          stroke-dasharray="1"
          pathLength="1"
          data-anim
          class="-rotate-90"
          :style="{ animation: `draw ${HOLD_MS - 130}ms linear 130ms both` }"
        />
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
        v-for="claim in claims"
        :key="claim.key"
        class="pointer-events-none absolute animate-shockwave rounded-full [--reach:1.7]"
        :style="{ ...box(claim.bird), boxShadow: `inset 0 0 0 2px ${colorOf(claim.bird)}` }"
      />
      <TransitionGroup :css="false" @enter="enter" @leave="leave">
        <div
          v-for="bird in state.birds"
          :key="bird"
          :data-bird="bird"
          class="pointer-events-none absolute z-10 p-[0.6%]"
          :style="box(bird)"
        >
          <div class="size-full origin-[50%_92%] transition-[scale] duration-150" :class="pressed === bird && '[scale:1.1_0.84]'">
            <PerchBird class="size-full" :color="colorOf(bird)" :seed="bird" :gaze="() => gazeOf(bird)" />
          </div>
        </div>
      </TransitionGroup>
      <TransitionGroup :css="false" @enter="visit">
        <div v-if="refusal" :key="refusal.key" class="pointer-events-none absolute z-20 p-[0.6%] opacity-0" :style="box(refusal.cell)">
          <PerchBird class="size-full" :color="colorOf(refusal.cell)" :seed="refusal.cell" :gaze="() => ({ x: 0, y: 1 })" />
        </div>
      </TransitionGroup>
      <HapticSwitch />
    </div>
  </div>
</template>

<style scoped>
/* Shoots from the bird to the cell it guards, and is pulled back. */
.warn {
  animation: warn 560ms ease-out both;
}
.flash {
  animation: flash 620ms ease-out both;
}
@keyframes flash {
  25% {
    opacity: 1;
  }
  0%,
  100% {
    opacity: 0;
  }
}
@keyframes warn {
  0% {
    stroke-dashoffset: 1;
    opacity: 0.9;
  }
  30%,
  60% {
    stroke-dashoffset: 0;
    opacity: 0.9;
  }
  100% {
    stroke-dashoffset: 0;
    opacity: 0;
  }
}
</style>
