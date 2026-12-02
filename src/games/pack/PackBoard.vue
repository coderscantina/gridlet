<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import HapticSwitch from '@/components/HapticSwitch.vue'
import { feedback } from '@/core/feedback'
import { palette, shade } from '@/core/gridPointer'
import { burst } from '@/core/particles'
import type { BoardEmits, BoardProps } from '@/core/types'
import { colOf, rowOf } from '@/lib/grid'
import { animate, prefersCalm, pull } from '@/lib/motion'
import { outline } from '@/lib/outline'
import { largestSide, type PackPuzzle } from './generator'
import { heightOf, landing, move, owners, widthOf, type PackState } from './rules'

const props = defineProps<BoardProps<PackPuzzle, PackState>>()
const emit = defineEmits<BoardEmits<PackState>>()
const { t } = useI18n()

/*
 * Board and tray share one coordinate system: hundredths of the width (cqw), from the top left corner.
 * Every piece is one element that moves between the two, so drops, hints and undo all fly by themselves.
 */
const PAD = 3
const TRAY_TOP = 104
const SLOT_HEIGHT = 20
const SLOT_GAP = 2
const HEIGHT = TRAY_TOP + SLOT_HEIGHT * 2 + SLOT_GAP

/** How far above a finger a piece from the tray floats, in cells, so it stays visible. */
const LIFT = 0.4

const root = ref<HTMLElement>()
const board = ref<HTMLElement>()
/** The held piece: where it is gripped, in cells from its corner, and where the pointer is, in cqw. */
const drag = ref<{ piece: number; grip: { x: number; y: number }; x: number; y: number; moved: boolean } | null>(null)
/** Stays on top while it flies to its place. */
const lastHeld = ref<number | null>(null)

const size = computed(() => props.puzzle.size)
const unit = computed(() => (100 - PAD * 2) / size.value)
const cells = computed(() => Array.from({ length: size.value ** 2 }, (_, i) => i))

const slotsPerRow = computed(() => Math.ceil(props.puzzle.pieces.length / 2))
const slotWidth = computed(() => (100 - SLOT_GAP * (slotsPerRow.value - 1)) / slotsPerRow.value)
const slots = computed(() =>
  props.puzzle.pieces.map((_, i) => ({
    x: (i % slotsPerRow.value) * (slotWidth.value + SLOT_GAP),
    y: TRAY_TOP + Math.floor(i / slotsPerRow.value) * (SLOT_HEIGHT + SLOT_GAP),
  })),
)
/** One scale for all pieces, so their sizes can be compared in the tray. */
const trayScale = computed(() => (Math.min(slotWidth.value, SLOT_HEIGHT) * 0.84) / (largestSide(props.puzzle.pieces) * unit.value))

const shapes = computed(() =>
  props.puzzle.pieces.map((cells, i) => {
    const filled = new Set(cells.map(String))
    return {
      width: widthOf(cells),
      height: heightOf(cells),
      path: outline(cells, 0.035, 0.17),
      seams: cells
        .map(
          ([r, c]) =>
            (filled.has(`${r},${c + 1}`) ? `M${c + 1} ${r + 0.2}v.6` : '') + (filled.has(`${r + 1},${c}`) ? `M${c + 0.2} ${r + 1}h.6` : ''),
        )
        .join(''),
      color: palette[i % palette.length]!,
    }
  }),
)

/** Top left corner of the held piece, in board cells. */
const held = computed(() => {
  const d = drag.value
  return d && { row: (d.y - PAD) / unit.value - d.grip.y, col: (d.x - PAD) / unit.value - d.grip.x }
})
const target = computed(() => {
  if (!drag.value?.moved || !held.value) return null
  return landing(props.puzzle, props.state, drag.value.piece, held.value.row, held.value.col)
})

function place(piece: number) {
  const { width, height } = shapes.value[piece]!
  const spot = props.state.at[piece]
  let x = 0
  let y = 0
  let scale = 1
  if (drag.value?.piece === piece && drag.value.moved && held.value) {
    x = PAD + held.value.col * unit.value
    y = PAD + held.value.row * unit.value
  } else if (spot === null || spot === undefined) {
    const slot = slots.value[piece]!
    scale = trayScale.value
    x = slot.x + (slotWidth.value - width * unit.value * scale) / 2
    y = slot.y + (SLOT_HEIGHT - height * unit.value * scale) / 2
  } else {
    x = PAD + colOf(spot, size.value) * unit.value
    y = PAD + rowOf(spot, size.value) * unit.value
  }
  return { width: `${width * unit.value}cqw`, height: `${height * unit.value}cqw`, translate: `${x}cqw ${y}cqw`, scale }
}

function pointIn(e: PointerEvent) {
  const box = root.value!.getBoundingClientRect()
  return { x: ((e.clientX - box.left) / box.width) * 100, y: ((e.clientY - box.top) / box.width) * 100 }
}

/** The piece under a point, on the board or anywhere in its tray slot. */
function pieceAt(x: number, y: number): number | null {
  const col = Math.floor((x - PAD) / unit.value)
  const row = Math.floor((y - PAD) / unit.value)
  if (row >= 0 && col >= 0 && row < size.value && col < size.value) return owners(props.puzzle, props.state)[row * size.value + col]!
  const slot = slots.value.findIndex((s) => x >= s.x && x <= s.x + slotWidth.value && y >= s.y && y <= s.y + SLOT_HEIGHT)
  return slot === -1 || props.state.at[slot] !== null ? null : slot
}

/** The held piece swings with the hand, like something gripped at one point. In degrees. */
const tilt = { value: 0, velocity: 0 }
let swing = 0
let stopSwinging: (() => void) | null = null
function sway(dt: number) {
  swing *= 0.0005 ** dt
  const moving = pull(tilt, Math.max(-5, Math.min(5, swing)), dt, 260, 16)
  root.value?.style.setProperty('--tilt', `${tilt.value.toFixed(2)}deg`)
  if (moving || drag.value) return true
  stopSwinging = null
  return false
}
onBeforeUnmount(() => stopSwinging?.())

const middleOf = (piece: number, spot: number) => ({
  x: PAD + (colOf(spot, size.value) + shapes.value[piece]!.width / 2) * unit.value,
  y: PAD + (rowOf(spot, size.value) + shapes.value[piece]!.height / 2) * unit.value,
})

/** Time a dropped piece takes to its place. The thud waits for it. */
const DROP_MS = 130

/** A piece drops into its place: it gives, its neighbours jolt, and dust flies from under its cells. */
function thud(piece: number, to: number) {
  if (prefersCalm()) return
  const bodies = root.value!.querySelectorAll<SVGElement>('[data-piece]')
  bodies[piece]?.animate(
    [
      { scale: 1, filter: 'brightness(1)' },
      { offset: 0.3, scale: 0.93, filter: 'brightness(1.5)' },
      { offset: 0.65, scale: 1.025, filter: 'brightness(1.1)' },
      { scale: 1, filter: 'brightness(1)' },
    ],
    { duration: 360, delay: DROP_MS, easing: 'ease-out' },
  )
  const from = middleOf(piece, to)
  props.state.at.forEach((spot, other) => {
    if (spot === null || other === piece) return
    const at = middleOf(other, spot)
    const distance = Math.hypot(at.x - from.x, at.y - from.y)
    const push = 42 / distance
    const away = `${((at.x - from.x) / distance) * push}cqw ${((at.y - from.y) / distance) * push}cqw`
    bodies[other]?.animate([{ translate: '0 0' }, { offset: 0.3, translate: away }, { translate: '0 0' }], {
      duration: 300,
      delay: DROP_MS + 40 + distance * 1.5,
      easing: 'cubic-bezier(0.3, 1.5, 0.5, 1)',
    })
  })
  setTimeout(() => {
    for (const [r, c] of props.puzzle.pieces[piece]!)
      burst(
        root.value,
        {
          x: (PAD + (colOf(to, size.value) + c + 0.5) * unit.value) / 100,
          y: (PAD + (rowOf(to, size.value) + r + 0.9) * unit.value) / HEIGHT,
        },
        {
          shape: 'drop',
          colors: [shapes.value[piece]!.color, '#f3f0ea'],
          count: 4,
          size: [1.5, 4],
          life: [260, 560],
          speed: [40, 190],
          angle: -Math.PI / 2,
          spread: 2.8,
          gravity: 520,
          drag: 0.6,
        },
      )
  }, DROP_MS)
}

function onPointerDown(e: PointerEvent) {
  if (props.solved || !root.value || drag.value) return
  const { x, y } = pointIn(e)
  const piece = pieceAt(x, y)
  if (piece === null) return
  root.value.setPointerCapture(e.pointerId)
  const spot = props.state.at[piece]
  const { width, height } = shapes.value[piece]!
  const grip =
    spot === null || spot === undefined
      ? { x: width / 2, y: e.pointerType === 'mouse' ? height / 2 : height + LIFT }
      : { x: (x - PAD) / unit.value - colOf(spot, size.value), y: (y - PAD) / unit.value - rowOf(spot, size.value) }
  drag.value = { piece, grip, x, y, moved: false }
  lastHeld.value = piece
  feedback.step(piece)
  if (!prefersCalm()) stopSwinging ??= animate(sway)
}

function onPointerMove(e: PointerEvent) {
  const d = drag.value
  if (!d) return
  const { x, y } = pointIn(e)
  const moved = d.moved || Math.hypot(x - d.x, y - d.y) > 2
  if (d.moved) swing += x - d.x
  if (moved) drag.value = { ...d, x, y, moved }
}

watch(
  target,
  (to) =>
    to !== null && drag.value && to !== props.state.at[drag.value.piece] && feedback.step(rowOf(to, size.value) + colOf(to, size.value)),
)

function put(piece: number, to: number | null) {
  emit('checkpoint')
  emit('update:state', move(props.state, piece, to))
  if (to === null) return feedback.back()
  feedback.place(props.state.at.filter((spot) => spot !== null).length, DROP_MS / 1000)
  feedback.crash(0.1, DROP_MS / 1000)
  thud(piece, to)
}

/** A tap takes a piece off the board. A drag puts it where the outline shows, or back where it came from. */
function onPointerUp() {
  const d = drag.value
  const to = target.value
  const at = held.value
  drag.value = null
  if (!d || !at || props.solved) return
  const from = props.state.at[d.piece]!
  if (!d.moved) return from === null ? undefined : put(d.piece, null)
  if (to !== null) return to === from ? undefined : put(d.piece, to)
  const { width, height } = shapes.value[d.piece]!
  const row = at.row + height / 2
  const col = at.col + width / 2
  const over = row >= 0 && col >= 0 && row <= size.value && col <= size.value
  if (from !== null && !over) put(d.piece, null)
  else if (over) feedback.bump()
}

const cancel = () => (drag.value = null)

watch(
  () => props.solved,
  (now, was) => {
    if (!now || was) return
    feedback.solved(props.puzzle.pieces.length, 0.06)
    emit('finale', board.value!)
  },
)
</script>

<template>
  <div
    ref="root"
    role="application"
    :aria-label="t('games.pack.board')"
    class="@container relative w-full touch-none select-none"
    :class="!solved && (drag ? 'cursor-grabbing' : 'cursor-grab')"
    :style="{ aspectRatio: `100 / ${HEIGHT}`, maxWidth: `${10000 / HEIGHT}cqh` }"
    @pointerdown="onPointerDown"
    @pointermove="onPointerMove"
    @pointerup="onPointerUp"
    @pointercancel="cancel"
    @lostpointercapture="cancel"
  >
    <div
      ref="board"
      class="absolute top-0 left-0 size-[100cqw] rounded-[1.75rem] bg-surface p-[3cqw] ring-1 ring-line transition-shadow duration-700"
      :class="solved && 'shadow-[0_0_60px_-10px_var(--a)]'"
    >
      <div class="grid size-full" :style="{ gridTemplateColumns: `repeat(${size}, 1fr)` }">
        <div v-for="cell in cells" :key="cell" class="m-0.5 rounded-lg bg-raised/70" />
      </div>
    </div>

    <div
      v-for="(slot, i) in slots"
      :key="i"
      class="absolute rounded-xl border transition-colors duration-300"
      :class="
        state.at[i] === null && !(drag?.piece === i && drag.moved)
          ? 'border-line bg-surface'
          : 'border-dashed border-line/70 bg-transparent'
      "
      :style="{ left: `${slot.x}cqw`, top: `${slot.y}cqw`, width: `${slotWidth}cqw`, height: `${SLOT_HEIGHT}cqw` }"
    />

    <svg
      v-if="drag && target !== null"
      :viewBox="`0 0 ${shapes[drag.piece]!.width} ${shapes[drag.piece]!.height}`"
      class="absolute top-0 left-0 overflow-visible"
      :style="{
        width: `${shapes[drag.piece]!.width * unit}cqw`,
        height: `${shapes[drag.piece]!.height * unit}cqw`,
        translate: `${PAD + colOf(target, size) * unit}cqw ${PAD + rowOf(target, size) * unit}cqw`,
      }"
      aria-hidden="true"
    >
      <path
        :d="shapes[drag.piece]!.path"
        :fill="shapes[drag.piece]!.color"
        fill-opacity="0.16"
        :stroke="shapes[drag.piece]!.color"
        stroke-width="0.045"
        stroke-dasharray="0.12 0.09"
      />
    </svg>

    <div
      v-for="(shape, i) in shapes"
      :key="`p${i}`"
      class="pointer-events-none absolute top-0 left-0 origin-top-left"
      :class="[
        drag?.piece === i && drag.moved
          ? 'z-20 transition-[scale] duration-150 ease-[cubic-bezier(0.34,1.6,0.64,1)]'
          : 'transition-[translate,scale] duration-250 ease-[cubic-bezier(0.2,0.9,0.3,1.08)]',
        lastHeld === i && 'z-10',
      ]"
      :style="place(i)"
    >
      <svg
        data-piece
        :viewBox="`0 0 ${shape.width} ${shape.height}`"
        class="size-full overflow-visible transition-[filter,rotate] duration-200"
        :class="[
          drag?.piece === i && drag.moved && 'rotate-(--tilt) drop-shadow-[0_14px_14px_rgb(0_0_0/0.55)] transition-[filter]!',
          dry && 'saturate-25',
        ]"
        :style="{ animation: solved ? `wave 800ms ease ${i * 60}ms both` : undefined }"
      >
        <path :d="shape.path" :fill="shade(shape.color, 'var(--color-ink)', 0.18)" />
        <path
          :d="shape.seams"
          stroke="var(--color-ink)"
          stroke-width="0.04"
          stroke-linecap="round"
          class="transition-[stroke-opacity] duration-500"
          :stroke-opacity="solved ? 0 : 0.22"
        />
      </svg>
    </div>
    <div
      v-if="solved"
      class="pointer-events-none absolute top-0 left-0 z-20 size-[100cqw] overflow-hidden rounded-[1.75rem]"
      aria-hidden="true"
    >
      <div class="absolute inset-y-0 -left-1/2 w-2/5 animate-glint bg-linear-to-r from-transparent via-white/45 to-transparent" />
    </div>
    <HapticSwitch />
  </div>
</template>
