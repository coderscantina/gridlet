<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import HapticSwitch from '@/components/HapticSwitch.vue'
import { feedback } from '@/core/feedback'
import { pointOnGrid } from '@/core/gridPointer'
import type { BoardEmits, BoardProps } from '@/core/types'
import { colOf, rowOf } from '@/lib/grid'
import { directions, isMultiplier, isTile, replay, solve, target, type Direction } from './rules'
import type { FusePuzzle } from './generator'
import type { FuseState } from '.'

const props = defineProps<BoardProps<FusePuzzle, FuseState>>()
const emit = defineEmits<BoardEmits<FuseState>>()
const { t } = useI18n()

const grid = ref<HTMLElement>()
const selected = ref<number | null>(null)
const cursor = ref(0)
const shaking = ref(false)
/** Active drag: the picked cell, where the pointer went down, and how far the tile follows it. */
const drag = ref<{ cell: number; x: number; y: number; dir: Direction | null; offset: number } | null>(null)

const size = computed(() => props.puzzle.size)
const slots = computed(() => Array.from({ length: size.value ** 2 }, (_, i) => i))
const board = computed(() => replay(props.puzzle.cells, props.state.moves))
const pieces = computed(() =>
  board.value.cells.flatMap((value, cell) => (value === 0 ? [] : [{ id: board.value.ids[cell]!, cell, value }])),
)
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
const dragTarget = computed(() => {
  const d = drag.value
  return d?.dir ? target(size.value, board.value.cells, d.cell, d.dir) : null
})

const exponent = (value: number) => Math.round(Math.log2(value))
/** Each doubling turns the hue a step, so equal values match at a glance. */
const colorOf = (value: number) => `oklch(0.8 0.13 ${(215 + exponent(value) * 31) % 360})`

const unit: Record<Direction, [number, number]> = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }

function place(cell: number) {
  let x = colOf(cell, size.value)
  let y = rowOf(cell, size.value)
  const d = drag.value
  if (d?.cell === cell && d.dir) {
    x += unit[d.dir][0] * d.offset
    y += unit[d.dir][1] * d.offset
  }
  return {
    left: `${(x / size.value) * 100}%`,
    top: `${(y / size.value) * 100}%`,
    width: `${100 / size.value}%`,
    height: `${100 / size.value}%`,
  }
}

/** Font size in container widths, shrinking for long numbers. */
const fontOf = (value: number) => {
  const digits = String(isMultiplier(value) ? 10 : value).length
  return `${(100 / size.value) * (digits <= 2 ? 0.36 : digits === 3 ? 0.29 : 0.23)}cqw`
}

function surface(value: number, cell: number) {
  const color = colorOf(value)
  const lifted = active.value === cell
  return {
    color,
    background: `color-mix(in oklch, ${color} ${lifted ? 30 : 18}%, var(--color-raised))`,
    boxShadow: `inset 0 0 0 1.5px color-mix(in oklch, ${color} ${lifted ? 90 : 40}%, transparent)${lifted ? `, 0 12px 28px -10px ${color}` : ''}`,
  }
}

function move(from: number, to: number) {
  const mover = board.value.cells[from]!
  const other = board.value.cells[to]!
  emit('checkpoint')
  emit('update:state', { moves: [...props.state.moves, { from, to }] })
  if (isMultiplier(other)) feedback.checkpoint(exponent(mover))
  else feedback.place(exponent(mover) + 1)
  selected.value = null
  cursor.value = to
}

function reject() {
  shaking.value = true
  feedback.error()
}

function onPointerDown(e: PointerEvent) {
  if (props.solved || !grid.value) return
  const { x, y, cell } = pointOnGrid(grid.value, e, size.value, size.value, 0)
  cursor.value = cell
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

const keys: Record<string, Direction> = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' }

function onKey(e: KeyboardEvent) {
  if (props.solved) return
  const dir = keys[e.key]
  if (dir) {
    e.preventDefault()
    if (selected.value === null) {
      const [dc, dr] = unit[dir]
      const r = rowOf(cursor.value, size.value) + dr
      const c = colOf(cursor.value, size.value) + dc
      if (r >= 0 && c >= 0 && r < size.value && c < size.value) cursor.value = r * size.value + c
      return
    }
    const to = target(size.value, board.value.cells, selected.value, dir)
    return to === null ? reject() : move(selected.value, to)
  }
  if (e.key === 'Enter' || e.key === ' ') {
    e.preventDefault()
    if (isTile(board.value.cells[cursor.value]!)) select(cursor.value)
    else reject()
  }
  if (e.key === 'Escape') selected.value = null
}

watch(
  () => props.state.moves.length,
  () => (selected.value = null),
)

watch(
  () => props.solved,
  (now, was) => now && !was && feedback.solved(8, 0.05),
)
</script>

<template>
  <div
    role="application"
    tabindex="0"
    :aria-label="t('games.fuse.board')"
    class="group/board relative aspect-square w-full max-w-[100cqh] touch-none rounded-[1.75rem] bg-surface p-[3%] ring-1 ring-line transition-[box-shadow,filter] duration-700 outline-none select-none focus-visible:ring-2 focus-visible:ring-fg/50"
    :class="[shaking && 'animate-shake', solved && 'shadow-[0_0_60px_-10px_var(--a)]', dry && 'saturate-15']"
    @keydown="onKey"
    @animationend="shaking = false"
  >
    <div
      ref="grid"
      class="@container relative size-full"
      @pointerdown="onPointerDown"
      @pointermove="onPointerMove"
      @pointerup="onPointerUp"
      @pointercancel="onPointerCancel"
      @lostpointercapture="onPointerCancel"
    >
      <div v-for="cell in slots" :key="cell" class="absolute p-[3%]" :style="place(cell)">
        <div
          class="size-full rounded-xl bg-raised/60 transition-shadow"
          :class="cursor === cell && 'group-focus-visible/board:shadow-[inset_0_0_0_2px_var(--color-fg)]'"
        />
      </div>

      <TransitionGroup
        tag="div"
        class="absolute inset-0 transition-opacity duration-300"
        :class="stuck && 'opacity-35'"
        leave-active-class="transition duration-200 ease-out"
        leave-to-class="scale-75 opacity-0"
      >
        <div
          v-for="piece in pieces"
          :key="piece.id"
          class="absolute p-[3%] ease-[cubic-bezier(0.2,0.9,0.3,1.1)]"
          :class="[
            drag?.cell === piece.cell ? 'z-20 transition-none' : 'transition-[left,top] duration-200',
            active === piece.cell && 'z-20',
          ]"
          :style="place(piece.cell)"
        >
          <div v-if="isMultiplier(piece.value)" class="grid size-full place-items-center">
            <div
              class="absolute size-[66%] rotate-45 rounded-lg border-2 border-dashed transition-colors duration-200"
              :class="targets.has(piece.cell) ? 'animate-glow border-(--b) bg-(--b)/20' : 'border-muted/60 bg-ink/60'"
            />
            <span class="relative font-display font-extrabold text-fg tabular-nums" :style="{ fontSize: fontOf(piece.value) }">
              ×{{ -piece.value }}
            </span>
          </div>
          <div
            v-else
            class="relative grid size-full place-items-center rounded-xl transition-[background,box-shadow,scale] duration-200"
            :class="active === piece.cell && 'scale-105'"
            :style="{
              ...surface(piece.value, piece.cell),
              animation: solved ? 'wave 800ms ease both' : undefined,
            }"
          >
            <span
              :key="piece.value"
              class="animate-pop font-display leading-none font-extrabold tabular-nums"
              :style="{ fontSize: fontOf(piece.value) }"
            >
              {{ piece.value }}
            </span>
            <span
              v-if="targets.has(piece.cell)"
              class="pointer-events-none absolute inset-0 animate-glow rounded-xl"
              :class="dragTarget === piece.cell && 'animate-none'"
              :style="{ boxShadow: `inset 0 0 0 2.5px ${colorOf(piece.value)}, 0 0 22px -4px ${colorOf(piece.value)}` }"
            />
          </div>
        </div>
      </TransitionGroup>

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
