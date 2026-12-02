<script setup lang="ts">
import { KeyIcon } from '@heroicons/vue/16/solid'
import { computed, nextTick, onBeforeUnmount, ref, shallowRef, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import HapticSwitch from '@/components/HapticSwitch.vue'
import { feedback, WAVE_MS } from '@/core/feedback'
import { advance, mix, palette, pointOnGrid, samples, type Track } from '@/core/gridPointer'
import { burst } from '@/core/particles'
import type { BoardEmits, BoardProps } from '@/core/types'
import type { Point } from '@/lib/curve'
import { colOf, neighbors, rowOf } from '@/lib/grid'
import { prefersCalm } from '@/lib/motion'
import type { WeavePuzzle } from './generator'
import { extend, match, read, type FoundWord, type WeaveState } from './rules'
import WeaveRibbon, { type RibbonShape } from './WeaveRibbon.vue'

const props = defineProps<BoardProps<WeavePuzzle, WeaveState>>()
const emit = defineEmits<BoardEmits<WeaveState>>()
const { t } = useI18n()

const clue = ref<HTMLElement>()
const grid = ref<HTMLElement>()
const trace = ref<number[]>([])
const moved = ref(false)
const shaking = ref(false)
const fresh = ref<number | null>(null)
const sketch = useTemplateRef('sketch')
const pointer = shallowRef<Point | null>(null)
/** Every press draws a ribbon of its own. */
const press = ref(0)
/** Ribbons on their way out, after a miss, an undo or a tap on a word. */
const leaving = shallowRef<{ id: number; letters: Point[]; from: RibbonShape; fill: string; how: 'out' | 'snap' }[]>([])
/** What a word that was just traced looked like under the finger. */
const origin = shallowRef<{ word: number; from: RibbonShape } | null>(null)
/** The swell a new word sends through itself and, from its middle, through the others. */
const swell = shallowRef<{ word: number; own: { force: number }; others: { at: Point; force: number } } | null>(null)
const nod = shallowRef<{ force: number } | null>(null)

const rows = computed(() => props.puzzle.rows)
const cols = computed(() => props.puzzle.cols)
const cells = computed(() => props.puzzle.letters.map((_, i) => i))
const letterCells = computed(() => cells.value.filter((c) => props.puzzle.letters[c]))
/** Blanks the letters enclose. Blanks that reach the edge aren't drawn, they give the board its shape. */
const holes = computed(() => {
  const inside = new Set(cells.value.filter((c) => !props.puzzle.letters[c]))
  const onEdge = (c: number) => neighbors(props.puzzle, c).length < 4
  const outside = [...inside].filter(onEdge)
  for (const cell of outside) inside.delete(cell)
  for (const cell of outside) {
    for (const next of neighbors(props.puzzle, cell)) if (inside.delete(next)) outside.push(next)
  }
  return [...inside]
})
/** Cool colours only, the warm ones belong to the key word's gradient. */
const colors = [1, 4, 2, 7, 6, 9, 10].map((i) => palette[i]!)
const colorOf = (word: number) => colors[word % colors.length]!
const strokeOf = (word: number) => (props.puzzle.words[word]!.key ? 'url(#weave-key)' : colorOf(word))
/** The key word's slots run through the game's gradient, like its line on the board. */
const slotColor = (slot: { i: number; key: boolean; length: number }, k: number) =>
  slot.key ? mix('var(--a)', 'var(--b)', k / (slot.length - 1)) : colorOf(slot.i)
const x = (cell: number) => colOf(cell, cols.value) + 0.5
const y = (cell: number) => rowOf(cell, cols.value) + 0.5
const lettersOf = (path: number[]): Point[] => path.map((c) => ({ x: x(c), y: y(c) }))
/** A ribbon gets the same points as long as its word stays where it is. */
const ribbons = computed(() => props.state.found.map((f) => ({ ...f, key: `${f.word}-${f.cells.join('.')}`, letters: lettersOf(f.cells) })))
const traced = computed(() => lettersOf(trace.value))
const TRACE = 'var(--color-fg)'
const HIT = 'var(--color-success)'

/** Cells of the word that just landed, with their position, so its letters bounce in reading order. */
const landing = computed(() => {
  const word = props.state.found.find((f) => f.word === fresh.value)
  return new Map(word?.cells.map((cell, k) => [cell, k]))
})

/**
 * What the finger does to the trace's end. It pulls it towards a letter that can follow and hardly
 * moves it towards one that can't. On the way back it pushes it along the ribbon.
 */
const finger = computed(() => {
  const end = trace.value.at(-1)
  if (end === undefined || !pointer.value) return undefined
  const dx = pointer.value.x - x(end)
  const dy = pointer.value.y - y(end)
  const flat = Math.abs(dx) > Math.abs(dy)
  const far = Math.abs(flat ? dx : dy)
  const way = { x: flat ? Math.sign(dx) : 0, y: flat ? 0 : Math.sign(dy) }
  const [col, row] = [colOf(end, cols.value) + way.x, rowOf(end, cols.value) + way.y]
  const next = col < 0 || row < 0 || col >= cols.value || row >= rows.value ? null : row * cols.value + col
  if (next !== null && next === trace.value.at(-2)) return { to: null, back: -Math.min(far, 0.7) }
  const open = next !== null && !!extend(props.puzzle, props.state, trace.value, next)
  const length = open ? Math.min(far, 0.75) : Math.min(far * 0.3, 0.14)
  return length < 0.04 ? { to: null, back: 0 } : { to: { x: x(end) + way.x * length, y: y(end) + way.y * length }, back: 0 }
})

function letterStyle(cell: number) {
  if (props.solved) return { animation: `wave 700ms ease ${(rowOf(cell, cols.value) + colOf(cell, cols.value)) * 70}ms both` }
  const k = landing.value.get(cell)
  if (k !== undefined) return { animation: `wave 520ms ease ${k * 55}ms both` }
  if (trace.value.includes(cell)) return { transform: 'scale(1.18)' }
  return undefined
}

const owner = computed(() => {
  const map = new Map<number, number>()
  for (const f of props.state.found) for (const c of f.cells) map.set(c, f.word)
  return map
})

const spelled = computed(() => trace.value.map((c) => props.puzzle.letters[c]).join(''))
const hit = computed(() => (trace.value.length > 1 ? match(props.puzzle, props.state, trace.value) : null))
/** The ribbon is glad about a word before the finger is. */
watch(hit, (word) => word !== null && (nod.value = { force: 4 }))

const slots = computed(() =>
  props.puzzle.words
    .map((w, i) => {
      const found = props.state.found.some((f) => f.word === i)
      const hinted = props.state.hinted.includes(i)
      const letters = [...w.word].map((ch, k) => (found || (hinted && k === 0) ? ch : ''))
      return { i, key: !!w.key, length: w.word.length, letters, found }
    })
    .sort((a, b) => Number(b.key) - Number(a.key)),
)

const hintedStarts = computed(() =>
  props.state.hinted.filter((i) => !props.state.found.some((f) => f.word === i)).map((i) => props.puzzle.words[i]!.cells[0]!),
)

/** Letters of a found word fly to their slots, one after the other. The slots wait for them. */
const FLIGHT_MS = 460
const FLIGHT_GAP_MS = 50
const arrival = (word: number, k: number) => (fresh.value === word ? FLIGHT_MS + k * FLIGHT_GAP_MS : 0)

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

let ids = 0
function dismiss(path: number[], from: RibbonShape, fill: string, how: 'out' | 'snap') {
  if (!prefersCalm()) leaving.value = [...leaving.value, { id: ids++, letters: lettersOf(path), from, fill, how }]
}
const whole = ({ cells }: FoundWord): RibbonShape => ({ reach: cells.length - 1, beads: cells.map(() => ({ value: 1, velocity: 0 })) })

/** Words that are gone from the board are pulled out of it, whoever took them back. */
watch(
  () => props.state.found,
  (now, was) => {
    for (const word of was)
      if (!now.includes(word) && !now.some((f) => f.word === word.word && f.cells.join() === word.cells.join()))
        dismiss(word.cells, whole(word), strokeOf(word.word), 'out')
  },
)

const part = (cell: number) => ({ x: x(cell) / cols.value, y: y(cell) / rows.value })

async function deliver(word: number, path: number[]) {
  const sparks = { shape: 'star', life: [350, 800], drag: 0.8, gravity: 160 } as const
  const { key } = props.puzzle.words[word]!
  const colors = key ? ['--a', '--b', '#ffffff'] : [colorOf(word), '#ffffff']
  path.forEach((cell, k) =>
    setTimeout(
      () => burst(grid.value, part(cell), { ...sparks, colors, count: key ? 8 : 4, size: [4, 10], speed: [40, key ? 260 : 170] }),
      k * 55,
    ),
  )
  if (prefersCalm()) return
  await nextTick()
  const box = grid.value?.getBoundingClientRect()
  if (!box) return
  const centre = { x: path.reduce((sum, c) => sum + x(c), 0) / path.length, y: path.reduce((sum, c) => sum + y(c), 0) / path.length }
  swell.value = { word, own: { force: 6 }, others: { at: centre, force: 4 } }
  path.forEach((cell, k) => {
    const slot = clue.value?.querySelector(`[data-slot="${word}-${k}"]`)
    if (!slot) return
    const to = slot.getBoundingClientRect()
    const from = { x: box.left + part(cell).x * box.width, y: box.top + part(cell).y * box.height }
    const [dx, dy] = [to.left + to.width / 2 - from.x, to.top + to.height / 2 - from.y]
    const size = (box.width / cols.value) * 0.6
    // A copy of the slot's final look, so nothing changes when it arrives.
    const chip = document.createElement('span')
    chip.textContent = props.puzzle.letters[cell]!
    chip.className = 'pointer-events-none fixed z-30 grid place-items-center font-display leading-none font-bold text-ink'
    Object.assign(chip.style, {
      left: `${from.x - size / 2}px`,
      top: `${from.y - size / 2}px`,
      width: `${size}px`,
      height: `${size}px`,
      fontSize: `${size * 0.58}px`,
      borderRadius: `${size * 0.27}px`,
      background: key ? mix('var(--a)', 'var(--b)', k / (path.length - 1)) : colorOf(word),
    })
    if (key) for (const name of ['--a', '--b']) chip.style.setProperty(name, getComputedStyle(slot).getPropertyValue(name))
    chip.setAttribute('aria-hidden', 'true')
    document.body.append(chip)
    // Up out of the board first, then in a bow to its slot.
    const bow = { x: dx * 0.15 + (dx < 0 ? 46 : -46), y: dy * 0.75 }
    const end = to.width / size
    const poses = Array.from({ length: 15 }, (_, i) => {
      const u = i / 14
      const lift = Math.sin(Math.min(1, u * 2.2) * Math.PI) * 0.28
      return {
        transform: `translate(${2 * u * (1 - u) * bow.x + u * u * dx}px, ${2 * u * (1 - u) * bow.y + u * u * dy}px) rotate(${Math.sin(u * Math.PI) * (dx < 0 ? -16 : 16)}deg) scale(${1 + (end - 1) * u + lift})`,
        opacity: Math.min(1, u * 8),
      }
    })
    chip.animate(poses, {
      duration: FLIGHT_MS,
      delay: k * FLIGHT_GAP_MS,
      easing: 'cubic-bezier(0.45, 0.05, 0.6, 1)',
      fill: 'both',
    }).onfinish = () => {
      chip.remove()
      slot.animate(
        [
          { scale: '1.35 0.7', easing: 'ease-out' },
          { offset: 0.4, scale: '0.88 1.18', easing: 'ease-in-out' },
          { offset: 0.7, scale: '1.06 0.95', easing: 'ease-in-out' },
          { scale: '1 1' },
        ],
        { duration: 360 },
      )
      burst(slot, { x: 0.5, y: 0.5 }, { ...sparks, colors, count: 3, size: [3, 6], speed: [30, 110] })
    }
  })
}

const isBlank = (cell: number) => !props.puzzle.letters[cell]
let track: Track | null = null
/** The trace is stuck behind the finger; it bumps once, not on every cell the finger moves on. */
let blocked = false

function onPointerDown(e: PointerEvent) {
  if (props.solved || !grid.value || !e.isPrimary || e.button !== 0) return
  const point = pointOnGrid(grid.value, e, rows.value, cols.value)
  if (isBlank(point.cell)) return
  grid.value.setPointerCapture(e.pointerId)
  moved.value = false
  press.value++
  pointer.value = point
  track = { x: point.x, y: point.y, last: point.cell, held: null }
  trace.value = [point.cell]
  blocked = false
  if (!owner.value.has(point.cell)) feedback.step(0)
}

/** Walks the cells the finger crossed since the last event, in order. */
function onPointerMove(e: PointerEvent) {
  if (!e.isPrimary || !trace.value.length || !grid.value || !track) return
  const start = trace.value
  let current = start
  for (const sample of samples(e)) {
    const point = pointOnGrid(grid.value, sample, rows.value, cols.value, 0.2)
    pointer.value = point
    for (const cell of advance(track, point, cols.value)) {
      moved.value = true
      if (owner.value.has(start[0]!)) continue
      const next = extend(props.puzzle, props.state, current, cell)
      if (!next && !blocked) feedback.bump()
      blocked = !next
      current = next ?? current
    }
  }
  trace.value = current
  if (current.length < start.length) feedback.back()
  for (let k = start.length; k < current.length; k++) feedback.step(k, (k - start.length) * 0.026)
}

function onPointerUp(e: PointerEvent) {
  if (!e.isPrimary) return
  // A flick often ends well past the last move event.
  onPointerMove(e)
  finish()
}

function cancel() {
  trace.value = []
  pointer.value = track = null
}

function finish() {
  const path = trace.value
  const held = track?.held ?? null
  const from = sketch.value?.shape()
  const color = hit.value === null ? TRACE : HIT
  cancel()
  if (!path.length || props.solved) return
  const start = path[0]!
  if (!moved.value && owner.value.has(start)) {
    emit('checkpoint')
    feedback.back()
    emit('update:state', { ...props.state, found: props.state.found.filter((f) => f.word !== owner.value.get(start)) })
    return
  }
  if (owner.value.has(start)) return
  const result = read(props.puzzle, props.state, path, held)
  if (!result) {
    if (path.length > 2) {
      emit('spill')
      shaking.value = true
      feedback.error()
    }
    if (from) dismiss(path, from, path.length > 2 ? 'var(--color-danger)' : color, path.length > 2 ? 'snap' : 'out')
    return
  }
  emit('checkpoint')
  fresh.value = result.word
  origin.value = from ? { word: result.word, from } : null
  feedback.sweep(result.cells.length, 0.055, props.state.found.length * 2)
  emit('update:state', { ...props.state, found: [...props.state.found, result] })
  void deliver(result.word, result.cells)
}

watch(
  () => props.solved,
  (now, was) => {
    if (!now || was) return
    feedback.solved(rows.value + cols.value, 0.07)
    emit('finale', grid.value!)
    if (prefersCalm()) return
    // Through every word first, then out from the middle when the confetti flies.
    const middle = { x: cols.value / 2, y: rows.value / 2 }
    later(() => (swell.value = { word: -1, own: { force: 0 }, others: { at: middle, force: 13 } }), WAVE_MS)
  },
)
</script>

<template>
  <div class="flex size-full flex-col gap-3 transition-[filter] duration-700 sm:gap-4" :class="dry && 'saturate-15'">
    <div ref="clue" class="shrink-0 rounded-2xl bg-surface p-3 ring-1 ring-line short:px-3 short:py-2 sm:p-4">
      <p class="text-xs font-semibold text-muted short:sr-only">{{ t('games.weave.clue') }}</p>
      <p class="font-display text-lg font-bold short:text-base sm:text-xl">{{ puzzle.theme }}</p>
      <ul class="mt-2 flex flex-wrap gap-x-3 gap-y-1.5 short:mt-1 short:gap-x-2 short:gap-y-1 sm:mt-3 sm:gap-x-4 sm:gap-y-2">
        <li
          v-for="slot in slots"
          :key="slot.i"
          class="flex items-center gap-0.5"
          :aria-label="t(slot.key ? 'games.weave.key' : 'games.weave.letters', { n: slot.length })"
        >
          <KeyIcon v-if="slot.key" class="mr-0.5 size-4 text-(--a)" aria-hidden="true" />
          <span
            v-for="(letter, k) in slot.letters"
            :key="k"
            :data-slot="`${slot.i}-${k}`"
            class="grid size-5 place-items-center rounded-md font-display text-xs font-bold transition-all duration-200 short:size-4 short:rounded-sm short:text-[0.625rem] sm:size-6 sm:text-sm"
            :class="slot.found ? 'text-ink' : ['bg-raised text-fg ring-1', slot.key ? 'ring-(--a)/60' : 'ring-line']"
            :style="
              slot.found
                ? {
                    background: slotColor(slot, k),
                    transitionDelay: `${arrival(slot.i, k)}ms`,
                    transitionDuration: fresh === slot.i ? '1ms' : undefined,
                  }
                : undefined
            "
          >
            <span
              v-if="letter"
              :key="String(slot.found)"
              class="animate-pop"
              :style="fresh === slot.i && slot.found ? { animation: `pop 1ms ${arrival(slot.i, k)}ms both` } : undefined"
            >
              {{ letter }}
            </span>
          </span>
        </li>
      </ul>
    </div>

    <div class="relative flex min-h-0 flex-1 items-center justify-center [container-type:size]">
      <div
        class="relative w-full rounded-[1.75rem] bg-surface p-[3%] ring-1 ring-line transition-shadow duration-700"
        :class="[shaking && 'animate-shake', solved && 'shadow-[0_0_60px_-10px_var(--a)]']"
        :style="{ maxWidth: `calc(94cqh * ${cols} / ${rows})` }"
        @animationend="shaking = false"
      >
        <div class="pointer-events-none absolute -top-12 left-1/2 z-10 -translate-x-1/2">
          <Transition
            enter-from-class="translate-y-3 scale-75 opacity-0"
            leave-to-class="scale-90 opacity-0"
            enter-active-class="transition duration-200 ease-[cubic-bezier(0.34,1.6,0.64,1)]"
            leave-active-class="transition duration-120"
          >
            <span
              v-if="trace.length > 1 && !owner.has(trace[0]!)"
              class="flex gap-[0.2em] rounded-xl px-3 py-1 font-display text-lg font-extrabold text-ink shadow-lg transition-[background-color,scale] duration-200 ease-[cubic-bezier(0.34,2,0.64,1)]"
              :class="hit !== null ? 'scale-112 bg-success' : 'bg-fg'"
            >
              <span v-for="(letter, k) in spelled" :key="k" class="animate-pop">{{ letter }}</span>
            </span>
          </Transition>
        </div>
        <div
          ref="grid"
          role="application"
          :aria-label="t('games.weave.board')"
          class="relative w-full touch-none select-none"
          :style="{ aspectRatio: `${cols} / ${rows}` }"
          @pointerdown="onPointerDown"
          @pointermove="onPointerMove"
          @pointerup="onPointerUp"
          @pointercancel="cancel"
          @lostpointercapture="trace.length && finish()"
        >
          <svg :viewBox="`0 0 ${cols} ${rows}`" class="absolute inset-0 size-full overflow-visible">
            <defs>
              <pattern id="weave-blank" width="0.16" height="0.16" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
                <rect width="0.16" height="0.16" fill="var(--color-ink)" />
                <line x1="0" y1="0" x2="0" y2="0.16" stroke="var(--color-line)" stroke-width="0.05" />
              </pattern>
              <linearGradient id="weave-key" gradientUnits="userSpaceOnUse" x1="0" y1="0" :x2="cols" :y2="rows">
                <stop offset="0" stop-color="var(--a)" />
                <stop offset="1" stop-color="var(--b)" />
              </linearGradient>
            </defs>
            <rect
              v-for="cell in letterCells"
              :key="cell"
              :x="x(cell) - 0.46"
              :y="y(cell) - 0.46"
              width="0.92"
              height="0.92"
              rx="0.18"
              fill="var(--color-raised)"
              data-anim
              class="transition-[scale] duration-250 ease-[cubic-bezier(0.34,1.8,0.64,1)]"
              :class="(owner.has(cell) || trace.includes(cell)) && 'scale-86'"
            />
            <rect
              v-for="cell in holes"
              :key="`b${cell}`"
              :x="x(cell) - 0.5"
              :y="y(cell) - 0.5"
              width="1"
              height="1"
              fill="url(#weave-blank)"
            />
            <WeaveRibbon
              v-for="ribbon in ribbons"
              :key="ribbon.key"
              :letters="ribbon.letters"
              :fill="strokeOf(ribbon.word)"
              :from="origin?.word === ribbon.word ? origin.from : undefined"
              :was="origin?.word === ribbon.word ? HIT : undefined"
              :pulse="swell?.word === ribbon.word ? swell.own : swell?.others"
            />
            <WeaveRibbon
              v-for="ribbon in leaving"
              :key="ribbon.id"
              :letters="ribbon.letters"
              :fill="ribbon.fill"
              :from="ribbon.from"
              :leaving="ribbon.how"
              @gone="leaving = leaving.filter((other) => other.id !== ribbon.id)"
            />
            <WeaveRibbon
              v-if="trace.length && !owner.has(trace[0]!)"
              ref="sketch"
              :key="press"
              :letters="traced"
              :finger
              :fill="hit !== null ? HIT : TRACE"
              :pulse="nod"
            />
            <circle
              v-for="cell in hintedStarts"
              :key="`h${cell}`"
              :cx="x(cell)"
              :cy="y(cell)"
              r="0.4"
              fill="none"
              stroke="var(--b)"
              stroke-width="0.06"
              class="animate-ping-soft"
              data-anim
            />
            <text
              v-for="cell in letterCells"
              :key="`t${cell}`"
              :x="x(cell)"
              :y="y(cell)"
              dy="0.15"
              text-anchor="middle"
              font-size="0.44"
              font-weight="800"
              class="font-display transition-[fill,transform] duration-200 ease-[cubic-bezier(0.34,1.8,0.64,1)]"
              :fill="
                owner.has(cell) || trace.includes(cell) ? 'var(--color-ink)' : hintedStarts.includes(cell) ? 'var(--b)' : 'var(--color-fg)'
              "
              :style="letterStyle(cell)"
              data-anim
            >
              {{ puzzle.letters[cell] }}
            </text>
          </svg>
          <HapticSwitch />
        </div>
      </div>
    </div>
  </div>
</template>
