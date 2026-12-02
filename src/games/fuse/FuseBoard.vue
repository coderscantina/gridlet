<script setup lang="ts">
import { computed, nextTick, onMounted, ref, shallowRef, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import HapticSwitch from '@/components/HapticSwitch.vue'
import JellyBox from '@/components/JellyBox.vue'
import JellyGloss from '@/components/JellyGloss.vue'
import { feedback, WAVE_MS } from '@/core/feedback'
import { pointOnGrid } from '@/core/gridPointer'
import { burst } from '@/core/particles'
import type { BoardEmits, BoardProps } from '@/core/types'
import { droplet, type Bulge, type Side } from '@/lib/jelly'
import { prefersCalm } from '@/lib/motion'
import { arrowKeys, colOf, directions, neighbor, rowOf, step, type Direction } from '@/lib/grid'
import FuseDebris from './FuseDebris.vue'
import { colorOf, exponent, fillOf, fontOf, labelOf } from './look'
import { fused, isMultiplier, isTile, replay, solve, target } from './rules'
import type { FusePuzzle } from './generator'
import type { FuseState } from '.'

const props = defineProps<BoardProps<FusePuzzle, FuseState>>()
const emit = defineEmits<BoardEmits<FuseState>>()
const { t } = useI18n()

const root = ref<HTMLElement>()
const grid = ref<HTMLElement>()
const debris = useTemplateRef('debris')
const selected = ref<number | null>(null)
const cursor = ref(0)
/** The cursor is for the keyboard, and goes away as soon as the board is touched. */
const pointing = ref(false)
const shaking = ref(false)
/** Active drag: the picked cell, where the pointer went down, and how far the tile follows it. */
const drag = ref<{ cell: number; x: number; y: number; dir: Direction | null; offset: number } | null>(null)

/** Time a fired tile takes to hit its target. The result shows on impact. */
const IMPACT_MS = 120
/** How long the pieces that fly out of the last tile have the stage, before the result covers them. */
const PILE_MS = 2300
/** A tile on its way into another one, with the value it still shows. */
const flight = shallowRef<{ id: number; was: number } | null>(null)
/** The last impact, for the flash and the ring around it. */
const impact = shallowRef<{ key: number; cell: number; color: string; force: number } | null>(null)

const size = computed(() => props.puzzle.size)
const slots = computed(() => Array.from({ length: size.value ** 2 }, (_, i) => i))
const board = computed(() => replay(props.puzzle.cells, props.state.moves))
const pieces = computed(() =>
  board.value.cells.flatMap((value, cell) => (value === 0 ? [] : [{ id: board.value.ids[cell]!, cell, value }])),
)
/** The tile that moves is drawn last, on top of the others. */
const stacked = computed(() => {
  const top = (id: number, cell: number) => Number(flight.value?.id === id || drag.value?.cell === cell)
  return [...pieces.value].sort((a, b) => top(a.id, a.cell) - top(b.id, b.cell))
})
/** Tiles that come back later, with an undo, grow out of the middle of their cell. */
const born = ref(false)
onMounted(() => (born.value = true))
/** Proven dead ends only; a search that runs out of budget stays quiet. */
const stuck = computed(() => !props.solved && solve(size.value, board.value.cells, props.puzzle.solution).status === 'dead')

const targetsOf = (cell: number) =>
  new Map(
    directions.flatMap((dir) => {
      const to = target(size.value, board.value.cells, cell, dir)
      return to === null ? [] : [[to, dir] as const]
    }),
  )
/** The tile whose targets light up: the one being dragged, else the selected one. */
const active = computed(() => (drag.value?.dir ? drag.value.cell : (selected.value ?? drag.value?.cell ?? null)))
const targets = computed(() => (active.value === null ? new Map<number, Direction>() : targetsOf(active.value)))
/** With a tile selected by a tap, only what it can hit stays bright. */
const faded = (cell: number) => selected.value !== null && !drag.value?.dir && cell !== selected.value && !targets.value.has(cell)
const dragTarget = computed(() => {
  const d = drag.value
  return d?.dir ? target(size.value, board.value.cells, d.cell, d.dir) : null
})

const shown = (piece: { id: number; value: number }) => (flight.value?.id === piece.id ? flight.value.was : piece.value)

const place = (cell: number) => ({
  left: `${(colOf(cell, size.value) / size.value) * 100}%`,
  top: `${(rowOf(cell, size.value) / size.value) * 100}%`,
  width: `${100 / size.value}%`,
  height: `${100 / size.value}%`,
})

const middleOf = (cell: number) => ({ x: colOf(cell, size.value) + 0.5, y: rowOf(cell, size.value) + 0.5 })
const front: Record<Direction, Side> = { up: 'top', right: 'right', down: 'bottom', left: 'left' }
const behind: Record<Direction, Side> = { up: 'bottom', right: 'left', down: 'top', left: 'right' }
const GAP = 0.05

/** A dragged tile stays stuck in its cell and stretches into the next one. */
function edgesOf(cell: number): Record<Side, number> {
  const [x, y] = [colOf(cell, size.value), rowOf(cell, size.value)]
  const edges = { top: y + GAP, right: x + 1 - GAP, bottom: y + 1 - GAP, left: x + GAP }
  const d = drag.value
  if (d?.cell !== cell || !d.dir) return edges
  const way = step[d.dir][0] + step[d.dir][1]
  edges[front[d.dir]] += way * d.offset * 0.8
  edges[behind[d.dir]] += way * d.offset * 0.22
  return edges
}

/** A tile that can be hit leans towards the one that comes. */
function bulgeOf(cell: number): Bulge | undefined {
  const dir = targets.value.get(cell)
  return dir && { [behind[dir]]: dragTarget.value === cell ? 0.1 : 0.05 }
}

const shock = shallowRef<{ at: { x: number; y: number }; force: number } | null>(null)

const part = (cell: number) => ({ x: (colOf(cell, size.value) + 0.5) / size.value, y: (rowOf(cell, size.value) + 0.5) / size.value })
const within = (selector: string) => [...(grid.value?.querySelectorAll<HTMLElement>(selector) ?? [])]

/** Everything around `cell` is pushed away from it and swings back, the closer the harder. `reach` is in cells. */
function shove(cell: number, force: number, reach: number) {
  if (prefersCalm()) return
  for (const el of within('[data-cell]')) {
    const at = Number(el.dataset.cell)
    const dx = colOf(at, size.value) - colOf(cell, size.value)
    const dy = rowOf(at, size.value) - rowOf(cell, size.value)
    const distance = Math.hypot(dx, dy)
    if (!distance || distance > reach) continue
    const push = (force * (1 - distance / (reach + 0.5))) / distance
    el.animate(
      [
        { translate: '0 0', easing: 'cubic-bezier(0.1, 0.8, 0.3, 1)' },
        { offset: 0.25, translate: `${dx * push}% ${dy * push}%`, easing: 'cubic-bezier(0.4, 0, 0.4, 1)' },
        { offset: 0.6, translate: `${dx * push * -0.25}% ${dy * push * -0.25}%` },
        { translate: '0 0' },
      ],
      { duration: 420, delay: distance * 28 },
    )
  }
}

/** The moment two tiles become one. Bigger numbers hit harder. */
function land(from: number, to: number, value: number) {
  flight.value = null
  const force = Math.min(1, exponent(value) / 10)
  const color = colorOf(value)
  impact.value = { key: props.state.moves.length, cell: to, color, force }
  shove(to, 4 + force * 9, 1.5 + force * 2)
  shock.value = { at: middleOf(to), force: 1 + force * 1.5 }
  const dx = colOf(to, size.value) - colOf(from, size.value)
  const dy = rowOf(to, size.value) - rowOf(from, size.value)
  const heading = Math.atan2(dy, dx)
  const spray = { colors: [color, '#ffffff'], size: [1.5, 3], life: [240, 560], drag: 0.85 } as const
  // Most of it carries on in the direction of the hit, the rest is squeezed out at the sides.
  burst(grid.value, part(to), {
    ...spray,
    shape: 'spark',
    count: 8 + Math.round(force * 14),
    speed: [120, 320 + force * 380],
    angle: heading,
    spread: 1.5,
  })
  for (const side of [-1, 1])
    burst(grid.value, part(to), {
      ...spray,
      shape: 'spark',
      count: 4 + Math.round(force * 6),
      speed: [80, 240 + force * 200],
      angle: heading + (side * Math.PI) / 2,
      spread: 0.7,
    })
  if (prefersCalm()) return
  void nextTick(() =>
    within(`[data-cell="${to}"][data-tile]`)[0]?.animate(
      [
        { scale: dx ? '0.74 1.2' : '1.2 0.74', filter: 'brightness(1.7)' },
        { offset: 0.35, scale: dx ? '1.16 0.9' : '0.9 1.16', filter: 'brightness(1.5)' },
        { offset: 0.65, scale: '0.97 1.02', filter: 'brightness(1.1)' },
        { scale: '1 1', filter: 'brightness(1)' },
      ],
      { duration: 420, easing: 'ease-out' },
    ),
  )
}

let landing: { timer: number; now: () => void } | null = null
/** A move that comes before the last tile has landed must not swallow its impact. */
function settleFlight() {
  if (!landing) return
  clearTimeout(landing.timer)
  landing.now()
}

function move(from: number, to: number) {
  settleFlight()
  const mover = board.value.cells[from]!
  const other = board.value.cells[to]!
  const result = fused(mover, other)
  emit('checkpoint')
  if (!prefersCalm()) {
    flight.value = { id: board.value.ids[from]!, was: mover }
    const now = () => {
      landing = null
      land(from, to, result)
    }
    landing = { timer: window.setTimeout(now, IMPACT_MS), now }
  }
  emit('update:state', { moves: [...props.state.moves, { from, to }] })
  if (isMultiplier(other)) feedback.checkpoint(exponent(mover), IMPACT_MS / 1000)
  else feedback.place(exponent(mover) + 1, IMPACT_MS / 1000)
  feedback.crash(Math.min(1, exponent(result) / 10), IMPACT_MS / 1000)
  selected.value = null
  cursor.value = to
}

/** Where a light running around a tile's edge is after `t` of a lap, from its middle, in half tile widths. */
function lap(t: number) {
  const along = (t % 1) * 4
  const side = Math.floor(along)
  const v = (along % 1) * 2 - 1
  return [
    { x: v, y: -1 },
    { x: 1, y: v },
    { x: -v, y: 1 },
    { x: -1, y: -v },
  ][side]!
}

/** A lit fuse runs around the last tile while the board draws breath, then it throws out every piece that went into it. */
function explode() {
  const cell = board.value.cells.findIndex((value) => value !== 0)
  const tile = within(`[data-cell="${cell}"][data-tile]`)[0]
  const color = colorOf(board.value.cells[cell]!)
  if (!tile) return
  if (prefersCalm()) return emit('finale', tile)
  emit('finale', tile, PILE_MS)

  const half = 0.5 / size.value
  const BURN_FROM = IMPACT_MS + 60
  const SPARKS = 34
  for (let i = 0; i < SPARKS; i++) {
    const t = i / SPARKS
    setTimeout(
      () => {
        const at = lap(t * 1.5)
        burst(
          grid.value,
          { x: part(cell).x + at.x * half * 0.9, y: part(cell).y + at.y * half * 0.9 },
          {
            shape: 'spark',
            colors: ['#fff6d6', '#ffd166', '#f5a03c'],
            count: 4,
            size: [1.2, 2.6],
            life: [160, 420],
            speed: [60, 260],
            gravity: 500,
          },
        )
      },
      BURN_FROM + t * (WAVE_MS - BURN_FROM),
    )
  }
  // Light is drawn in while it burns.
  setTimeout(
    () =>
      burst(grid.value, part(cell), {
        shape: 'spark',
        colors: [color, '#ffffff'],
        count: 46,
        radius: 190,
        speed: [-620, -380],
        size: [1.5, 3],
        life: [260, 330],
      }),
    WAVE_MS - 330,
  )
  tile.animate(
    [
      { scale: 1, rotate: '0deg', filter: 'brightness(1)' },
      ...Array.from({ length: 14 }, (_, i) => ({
        scale: 1 - i * 0.012,
        rotate: `${(i % 2 ? 1 : -1) * (0.6 + i * 0.45)}deg`,
        filter: `brightness(${1 + i * 0.07})`,
      })),
      { scale: 0.62, rotate: '0deg', filter: 'brightness(3)' },
    ],
    { duration: WAVE_MS - BURN_FROM, delay: BURN_FROM, easing: 'ease-in', composite: 'replace' },
  )

  setTimeout(() => {
    if (!grid.value) return
    feedback.boom()
    impact.value = { key: -1, cell, color, force: 4 }
    shove(cell, 90, size.value * 1.5)
    shock.value = { at: middleOf(cell), force: 4 }
    void debris.value?.release(cell)
    burst(grid.value, part(cell), {
      shape: 'drop',
      colors: ['#ffffff', '#ffe08a', '#ff9a3c', '#e8552e', '#4a2b33'],
      cools: true,
      count: 30,
      size: [14, 42],
      life: [260, 620],
      speed: [80, 520],
      drag: 0.97,
      gravity: -200,
    })
    burst(grid.value, part(cell), {
      shape: 'spark',
      colors: ['#ffffff', '#ffd166', color],
      count: 40,
      size: [2, 4],
      life: [250, 600],
      speed: [400, 1500],
      drag: 0.95,
    })
    root.value?.animate(
      Array.from({ length: 9 }, (_, i) => ({
        translate: i === 8 ? '0 0' : `${(i % 2 ? -1 : 1) * (11 - i * 1.3)}px ${(i % 3 ? 1 : -1) * (8 - i)}px`,
      })),
      { duration: 420 },
    )
    // Blown up like a balloon, and back to its size as the pieces leave it.
    tile.animate(
      [
        { scale: 0.62, filter: 'brightness(3)' },
        { offset: 0.12, scale: 1.75, filter: 'brightness(2)', easing: 'ease-out' },
        { offset: 0.8, scale: 1.12, filter: 'brightness(1.15)' },
        { offset: 0.9, scale: 0.93 },
        { scale: 1, filter: 'brightness(1)' },
      ],
      { duration: 850 },
    )
  }, WAVE_MS)
}

let kick: Animation | undefined
/** The last tile jerks with every piece it lets go. */
function recoil(color: string) {
  const cell = board.value.cells.findIndex((value) => value !== 0)
  // They come faster than one jerk takes, and must not add up.
  kick?.cancel()
  kick = within(`[data-cell="${cell}"][data-tile]`)[0]?.animate([{ scale: '1.14 0.88' }, { scale: '1 1' }], {
    duration: 130,
    composite: 'add',
  })
  burst(grid.value, part(cell), {
    shape: 'drop',
    colors: [color, '#ffffff'],
    count: 4,
    size: [3, 7],
    life: [200, 450],
    speed: [120, 420],
    angle: -Math.PI / 2,
    spread: 2.6,
    gravity: 900,
  })
}

function reject() {
  shaking.value = true
  feedback.error()
}

function onPointerDown(e: PointerEvent) {
  if (props.solved || !grid.value) return
  const { x, y, cell } = pointOnGrid(grid.value, e, size.value, size.value, 0)
  cursor.value = cell
  pointing.value = true
  grid.value.setPointerCapture(e.pointerId)
  drag.value = { cell, x, y, dir: null, offset: 0 }
}

function onPointerMove(e: PointerEvent) {
  const d = drag.value
  if (!d || !grid.value || !isTile(board.value.cells[d.cell]!)) return
  const { x, y } = pointOnGrid(grid.value, e, size.value, size.value, 0)
  const dx = x - d.x
  const dy = y - d.y
  if (Math.max(Math.abs(dx), Math.abs(dy)) < 0.25) {
    drag.value = { ...d, dir: null, offset: 0 }
    return
  }
  const dir: Direction = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up'
  const to = target(size.value, board.value.cells, d.cell, dir)
  const reach = to === null ? 0.15 : 1
  if (to !== null && to !== dragTarget.value) feedback.step(exponent(board.value.cells[d.cell]!))
  if (to === null && dir !== d.dir) feedback.bump()
  drag.value = { ...d, dir, offset: Math.min(Math.abs(dir === 'left' || dir === 'right' ? dx : dy), reach) }
}

/** A drag fires the tile; a tap selects a tile, or fires the selected one at a highlighted target. */
function onPointerUp(e: PointerEvent) {
  const d = drag.value
  if (!d || !grid.value) return
  const fired = dragTarget.value
  drag.value = null
  if (d.dir) {
    if (fired !== null) move(d.cell, fired)
    return
  }
  if (pointOnGrid(grid.value, e, size.value, size.value, 0).cell !== d.cell) return
  const from = selected.value
  if (from !== null && from !== d.cell && targetsOf(from).has(d.cell)) move(from, d.cell)
  else select(d.cell)
}

/** Selects the tile in `cell`. An empty cell, or the tile that is already selected, clears the selection. */
function select(cell: number) {
  const value = board.value.cells[cell]!
  const next = isTile(value) && selected.value !== cell ? cell : null
  if (next !== null) feedback.step(exponent(value))
  else if (selected.value !== null) feedback.back()
  selected.value = next
}

function onPointerCancel() {
  drag.value = null
}

function onKey(e: KeyboardEvent) {
  if (props.solved) return
  const dir = arrowKeys[e.key]
  if (dir) {
    e.preventDefault()
    pointing.value = false
    if (selected.value === null) {
      cursor.value = neighbor(size.value, cursor.value, dir) ?? cursor.value
      return
    }
    const to = target(size.value, board.value.cells, selected.value, dir)
    return to === null ? reject() : move(selected.value, to)
  }
  if (e.key === 'Enter' || e.key === ' ') {
    e.preventDefault()
    pointing.value = false
    if (isTile(board.value.cells[cursor.value]!)) select(cursor.value)
    else reject()
  }
  if (e.key === 'Escape') selected.value = null
}

watch(
  () => props.state.moves.length,
  (now, was) => {
    selected.value = null
    if (now > was || !landing) return
    // Undone before it has landed.
    clearTimeout(landing.timer)
    landing = flight.value = null
  },
)

watch(
  () => props.solved,
  (now, was) => {
    if (!now || was) return
    feedback.solved(8, 0.05)
    explode()
  },
  { flush: 'post' },
)
</script>

<template>
  <div
    ref="root"
    role="application"
    tabindex="0"
    :aria-label="t('games.fuse.board')"
    class="group/board relative w-full max-w-[100cqh] touch-none rounded-[1.75rem] bg-surface p-[3%] ring-1 ring-line transition-[box-shadow,filter] duration-700 outline-none select-none focus-visible:ring-2 focus-visible:ring-fg/50"
    :class="[shaking && 'animate-shake', solved && 'shadow-[0_0_60px_-10px_var(--a)]', dry && 'saturate-15']"
    @keydown="onKey"
    @animationend="shaking = false"
  >
    <div
      ref="grid"
      class="@container relative aspect-square w-full"
      @pointerdown="onPointerDown"
      @pointermove="onPointerMove"
      @pointerup="onPointerUp"
      @pointercancel="onPointerCancel"
      @lostpointercapture="onPointerCancel"
    >
      <div v-for="cell in slots" :key="cell" class="absolute p-[1%]" :style="place(cell)">
        <div :data-cell="cell" class="size-full rounded-xl bg-raised/60" />
      </div>

      <FuseDebris ref="debris" :cells="puzzle.cells" :size @out="recoil" />

      <svg
        :viewBox="`0 0 ${size} ${size}`"
        class="pointer-events-none absolute inset-0 size-full overflow-visible transition-opacity duration-300"
        :class="[stuck && 'opacity-35', solved && 'z-20']"
      >
        <JellyGloss />
        <TransitionGroup
          tag="g"
          :leave-active-class="flight ? 'transition-opacity duration-0 delay-[120ms]' : 'transition-opacity duration-150'"
          leave-to-class="opacity-0"
        >
          <template v-for="piece in stacked" :key="piece.id">
            <g
              v-if="isMultiplier(piece.value)"
              :data-cell="piece.cell"
              data-anim
              class="transition-opacity duration-200"
              :class="faded(piece.cell) && 'opacity-35'"
            >
              <circle
                v-if="targets.has(piece.cell)"
                :cx="middleOf(piece.cell).x"
                :cy="middleOf(piece.cell).y"
                r="0.46"
                fill="none"
                stroke="var(--b)"
                stroke-width="0.1"
                class="animate-glow"
              />
              <circle
                :cx="middleOf(piece.cell).x"
                :cy="middleOf(piece.cell).y"
                r="0.36"
                fill="var(--color-ink)"
                stroke="var(--color-fg)"
                stroke-width="0.045"
              />
              <text
                :x="middleOf(piece.cell).x"
                :y="middleOf(piece.cell).y"
                dy="0.35em"
                text-anchor="middle"
                :font-size="fontOf(piece.value)"
                class="fill-fg font-display font-extrabold"
              >
                {{ labelOf(piece.value) }}
              </text>
            </g>
            <JellyBox
              v-else
              v-slot="{ x, y }"
              :data-cell="piece.cell"
              data-tile
              data-anim
              :edges="edgesOf(piece.cell)"
              :bulge="bulgeOf(piece.cell)"
              :from="born ? droplet(middleOf(piece.cell)) : undefined"
              :shock
              :fill="fillOf(shown(piece))"
              :stroke="selected === piece.cell && !drag?.dir ? 'var(--color-fg)' : undefined"
              :give="0.05"
              class="transition-opacity duration-200"
              :class="faded(piece.cell) && 'opacity-35'"
              gloss
            >
              <text
                :x
                :y
                dy="0.35em"
                text-anchor="middle"
                :font-size="fontOf(shown(piece))"
                class="fill-ink font-display font-extrabold tabular-nums"
              >
                {{ shown(piece) }}
              </text>
            </JellyBox>
          </template>
        </TransitionGroup>
        <rect
          v-if="!pointing && !solved && cursor !== selected"
          :x="middleOf(cursor).x - 0.47"
          :y="middleOf(cursor).y - 0.47"
          width="0.94"
          height="0.94"
          rx="0.2"
          fill="none"
          stroke="var(--color-fg)"
          stroke-width="0.04"
          class="opacity-0 group-focus-visible/board:opacity-100"
        />
      </svg>

      <div v-if="impact" :key="impact.key" class="pointer-events-none absolute z-30" :style="place(impact.cell)" aria-hidden="true">
        <span
          class="absolute inset-0 animate-shockwave rounded-full"
          :style="{
            '--reach': 1.5 + impact.force,
            boxShadow: `inset 0 0 0 ${impact.force > 1 ? 1 : 2.5}px ${impact.color}, 0 0 24px ${impact.color}`,
          }"
        />
        <span
          v-if="impact.force > 1"
          class="absolute inset-0 animate-shockwave rounded-full bg-white [animation-duration:280ms]"
          :style="{ '--reach': 4 }"
        />
      </div>

      <Transition enter-from-class="translate-y-2 opacity-0" enter-active-class="transition duration-300">
        <p
          v-if="stuck"
          class="pointer-events-none absolute inset-x-[10%] top-1/2 z-30 -translate-y-1/2 rounded-xl bg-ink/90 px-4 py-3 text-center text-sm font-semibold text-balance ring-1 ring-line"
        >
          {{ t('games.fuse.stuck') }}
        </p>
      </Transition>
      <HapticSwitch />
    </div>
  </div>
</template>
