<script setup lang="ts">
import { KeyIcon } from '@heroicons/vue/16/solid'
import { computed, nextTick, ref, shallowRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import HapticSwitch from '@/components/HapticSwitch.vue'
import { feedback } from '@/core/feedback'
import { advance, mix, palette, pointOnGrid, samples, type Track } from '@/core/gridPointer'
import { burst } from '@/core/particles'
import type { BoardEmits, BoardProps } from '@/core/types'
import { colOf, neighbors, rowOf } from '@/lib/grid'
import { prefersCalm } from '@/lib/motion'
import type { WeavePuzzle } from './generator'
import { extend, match, read, type WeaveState } from './rules'

const props = defineProps<BoardProps<WeavePuzzle, WeaveState>>()
const emit = defineEmits<BoardEmits<WeaveState>>()
const { t } = useI18n()

const clue = ref<HTMLElement>()
const grid = ref<HTMLElement>()
const trace = ref<number[]>([])
const moved = ref(false)
const shaking = ref(false)
const fresh = ref<number | null>(null)
/** The last trace that was no word. It turns red and fades. */
const missed = shallowRef<number[] | null>(null)
const pointer = ref<{ x: number; y: number } | null>(null)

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
const points = (path: number[]) => path.map((c) => `${x(c)},${y(c)}`).join(' ')

/** Cells of the word that just landed, with their position, so its letters bounce in reading order. */
const landing = computed(() => {
  const word = props.state.found.find((f) => f.word === fresh.value)
  return new Map(word?.cells.map((cell, k) => [cell, k]))
})

/** The trace's loose end: a short stretch from the last letter toward the finger. */
const tail = computed(() => {
  const end = trace.value.at(-1)
  if (end === undefined || !pointer.value || owner.value.has(trace.value[0]!)) return null
  const dx = pointer.value.x - x(end)
  const dy = pointer.value.y - y(end)
  const length = Math.hypot(dx, dy)
  if (length < 0.05) return null
  const scale = Math.min(length, 0.55) / length
  return { x: x(end) + dx * scale, y: y(end) + dy * scale }
})

function letterStyle(cell: number) {
  if (props.solved) return { animation: `wave 700ms ease ${(rowOf(cell, cols.value) + colOf(cell, cols.value)) * 70}ms both` }
  const k = landing.value.get(cell)
  if (k !== undefined) return { animation: `wave 520ms ease ${k * 55}ms both`, transitionDelay: `${(k / landing.value.size) * 200}ms` }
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
  path.forEach((cell, k) => {
    const slot = clue.value?.querySelector(`[data-slot="${word}-${k}"]`)
    if (!slot) return
    const to = slot.getBoundingClientRect()
    const from = { x: box.left + part(cell).x * box.width, y: box.top + part(cell).y * box.height }
    const [dx, dy] = [to.left + to.width / 2 - from.x, to.top + to.height / 2 - from.y]
    const letter = document.createElement('span')
    letter.textContent = props.puzzle.letters[cell]!
    letter.className = 'pointer-events-none fixed z-30 font-display leading-none font-extrabold text-fg'
    const size = (box.width / cols.value) * 0.44
    Object.assign(letter.style, { left: `${from.x}px`, top: `${from.y}px`, fontSize: `${size}px`, translate: '-50% -50%' })
    letter.setAttribute('aria-hidden', 'true')
    document.body.append(letter)
    letter.animate(
      [
        { transform: 'none', opacity: 0 },
        { offset: 0.12, transform: 'translateY(-6px) scale(1.35)', opacity: 1 },
        { offset: 0.5, transform: `translate(${dx * 0.3 + (k % 2 ? 14 : -14)}px, ${dy * 0.45}px) scale(1.15)`, opacity: 1 },
        { transform: `translate(${dx}px, ${dy}px) scale(${(to.width * 0.55) / size})`, opacity: 1 },
      ],
      { duration: FLIGHT_MS, delay: k * FLIGHT_GAP_MS, easing: 'ease-in', fill: 'backwards' },
    ).onfinish = () => {
      letter.remove()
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
      missed.value = path
      shaking.value = true
      feedback.error()
    }
    return
  }
  emit('checkpoint')
  fresh.value = result.word
  feedback.sweep(result.cells.length, 0.055, props.state.found.length * 2)
  emit('update:state', { ...props.state, found: [...props.state.found, result] })
  void deliver(result.word, result.cells)
}

watch(
  () => props.solved,
  (now, was) => now && !was && feedback.solved(rows.value + cols.value, 0.07),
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
            :style="slot.found ? { background: slotColor(slot, k), transitionDelay: `${arrival(slot.i, k)}ms` } : undefined"
          >
            <span v-if="letter" :key="String(slot.found)" class="animate-pop" :style="{ animationDelay: `${arrival(slot.i, k)}ms` }">
              {{ letter }}
            </span>
          </span>
        </li>
      </ul>
    </div>

    <div class="relative flex min-h-0 flex-1 items-center justify-center [container-type:size]">
      <div class="pointer-events-none absolute -top-11 left-1/2 z-10 -translate-x-1/2">
        <Transition
          enter-from-class="opacity-0 translate-y-2"
          leave-to-class="opacity-0"
          enter-active-class="transition duration-150"
          leave-active-class="transition duration-150"
        >
          <span
            v-if="trace.length > 1 && !owner.has(trace[0]!)"
            class="block rounded-xl px-3 py-1 font-display text-lg font-extrabold tracking-[0.2em] shadow-lg transition-colors"
            :class="hit !== null ? 'bg-success text-ink' : 'bg-fg text-ink'"
          >
            {{ spelled }}
          </span>
        </Transition>
      </div>

      <div
        class="w-full rounded-[1.75rem] bg-surface p-[3%] ring-1 ring-line transition-shadow duration-700"
        :class="[shaking && 'animate-shake', solved && 'shadow-[0_0_60px_-10px_var(--a)]']"
        :style="{ maxWidth: `calc(94cqh * ${cols} / ${rows})` }"
        @animationend="shaking = false"
      >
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
            <polyline
              v-for="f in state.found"
              :key="`${f.word}-${f.cells.join('.')}`"
              :points="points(f.cells)"
              fill="none"
              :stroke="strokeOf(f.word)"
              stroke-width="0.7"
              stroke-linecap="round"
              stroke-linejoin="round"
              pathLength="1"
              stroke-dasharray="1"
              :class="fresh === f.word ? 'animate-[draw_260ms_ease-out_forwards]' : ''"
            />
            <polyline
              v-if="missed"
              :key="missed.join('.')"
              :points="points(missed)"
              fill="none"
              stroke="var(--color-danger)"
              stroke-width="0.62"
              stroke-linecap="round"
              stroke-linejoin="round"
              class="animate-cool [--glow:0.9] [animation-duration:600ms]"
              @animationend.stop="missed = null"
            />
            <polyline
              v-if="trace.length && !owner.has(trace[0]!)"
              :points="points(trace)"
              fill="none"
              :stroke="hit !== null ? 'var(--color-success)' : 'var(--color-fg)'"
              stroke-opacity="0.85"
              stroke-width="0.62"
              stroke-linecap="round"
              stroke-linejoin="round"
            />
            <line
              v-if="tail"
              :x1="x(trace.at(-1)!)"
              :y1="y(trace.at(-1)!)"
              :x2="tail.x"
              :y2="tail.y"
              :stroke="hit !== null ? 'var(--color-success)' : 'var(--color-fg)'"
              stroke-opacity="0.5"
              stroke-width="0.36"
              stroke-linecap="round"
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
              class="font-display transition-[fill,transform] duration-150"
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
