<script setup lang="ts">
import { onBeforeUnmount, shallowRef, watch } from 'vue'
import type { Point } from '@/lib/curve'
import { animate, prefersCalm, pull, type Spring } from '@/lib/motion'
import { distanceAt, gooPath, RADIUS, timeAt } from './goo'

/**
 * The puck, a drop of goo. Its front goes where the rules say, its end is dragged along,
 * and what stops it squashes it. The board starts the slides and hears about them.
 */
const props = defineProps<{
  /** Where it lies at first, in cells. */
  start: Point
  /** How far the finger pulls its front out of its place. */
  lean: Point
}>()

interface Slide {
  from: Point
  /** One cell in the direction it goes. */
  way: Point
  length: number
  onCell: (index: number) => void
  onStop: () => void
}

/** A new slide doesn't wait for the last one, the puck hurries up instead. */
const HURRY = 0.05
/** A streak of goo on the floor dries up in this time. */
const DRYING = 0.75

const spring = (value = 0): Spring => ({ value, velocity: 0 })
const head = { x: spring(props.start.x), y: spring(props.start.y) }
const tail = { x: spring(props.start.x), y: spring(props.start.y) }
/** Squeezed along `axis`, 0 is round. */
const squash = spring()
const swell = spring()
let axis: Point = { x: 1, y: 0 }
let rest = props.start
let plump = 0

let slides: (Slide & { t: number; rate: number; passed: number })[] = []
let streaks: { from: Point; to: Point; age: number; drops: { at: number; side: number; size: number }[] }[] = []

const point = (p: typeof head): Point => ({ x: p.x.value, y: p.y.value })

function draw() {
  const [h, t] = [point(head), point(tail)]
  const size = 1 + swell.value
  const q = Math.max(-0.35, Math.min(0.42, squash.value))
  // It stays in touch with what it is squashed against.
  const edge = RADIUS * size
  const anchor = { x: h.x + axis.x * edge, y: h.y + axis.y * edge }
  const [along, across] = [1 - q, 1 + q * 0.75]
  const flat = axis.x !== 0
  const gap = Math.max(0, Math.min(1, q / 0.2)) * 0.08
  const back = { x: t.x - h.x, y: t.y - h.y }
  const stretch = Math.hypot(back.x, back.y)
  const drag = stretch ? Math.min(0.16, stretch * 0.2) / stretch : 0
  return {
    d: gooPath(h, t, size),
    transform: `translate(${anchor.x + axis.x * gap} ${anchor.y + axis.y * gap}) scale(${flat ? along : across} ${flat ? across : along}) translate(${-anchor.x} ${-anchor.y})`,
    head: h,
    core: { x: h.x + back.x * drag, y: h.y + back.y * drag },
    size,
    streaks: streaks.map(({ from, to, age, drops }) => {
      const left = (1 - age / DRYING) ** 1.5
      const way = { x: to.x - from.x, y: to.y - from.y }
      const length = Math.hypot(way.x, way.y) || 1
      const normal = { x: -way.y / length, y: way.x / length }
      const wide = 0.2 * left
      return {
        left,
        d: `M${from.x} ${from.y}L${to.x + normal.x * wide} ${to.y + normal.y * wide}A${wide} ${wide} 0 0 0 ${to.x - normal.x * wide} ${to.y - normal.y * wide}Z`,
        drops: drops
          .filter((drop) => drop.at < length)
          .map((drop) => ({
            x: from.x + (way.x / length) * drop.at + normal.x * drop.side,
            y: from.y + (way.y / length) * drop.at + normal.y * drop.side,
            r: drop.size * Math.min(1, left * 1.6),
          })),
      }
    }),
  }
}
const view = shallowRef(draw())

function frame(dt: number) {
  let moving = false
  let budget = dt
  while (slides[0] && budget > 0) {
    const slide = slides[0]
    slide.t += budget * slide.rate
    budget = 0
    const come = Math.min(slide.length, distanceAt(slide.t))
    for (const side of ['x', 'y'] as const) {
      const onWay = slide.from[side] + slide.way[side] * come
      // Off the line only when it is still swinging from before.
      if (slide.way[side]) head[side].value = onWay
      else head[side].value += (onWay - head[side].value) * (1 - Math.exp(-dt * 30))
      head[side].velocity = 0
      tail[side].velocity = 0
      tail[side].value += (head[side].value - tail[side].value) * (1 - Math.exp(-dt * 13))
    }
    const streak = streaks.at(-1)
    if (streak) streak.to = point(tail)
    while (slide.passed < Math.floor(come + 1e-6)) slide.onCell(slide.passed++)
    if (come < slide.length) return finish(true)
    const late = slide.t - timeAt(slide.length)
    slides.shift()
    axis = slide.way
    squash.velocity = 4.5 + Math.min(1, slide.length / 5) * 5.5
    slide.onStop()
    if (slides[0]) {
      budget = late / slide.rate
      begin(slides[0])
    }
  }
  for (const side of ['x', 'y'] as const) {
    moving = pull(head[side], rest[side] + props.lean[side], dt, 620, 25) || moving
    moving = pull(tail[side], rest[side] - props.lean[side] * 0.35, dt, 330, 21) || moving
  }
  const streak = streaks.at(-1)
  if (streak && !streak.age) streak.to = point(tail)
  return finish(moving)
}

function finish(moving: boolean) {
  const dt = lastDt
  moving = pull(squash, 0, dt, 560, 13) || moving
  moving = pull(swell, plump, dt, 420, 15) || moving
  // The one that is being left behind stays wet until the puck stops.
  streaks.forEach((streak, i) => {
    if (i < streaks.length - 1 || !slides.length) streak.age += dt
  })
  streaks = streaks.filter((streak) => streak.age < DRYING)
  view.value = draw()
  moving ||= !!slides.length || !!streaks.length
  if (!moving) stop = null
  return moving
}

let lastDt = 0
let stop: (() => void) | null = null
function wake() {
  if (prefersCalm()) {
    for (const side of ['x', 'y'] as const) head[side].value = tail[side].value = rest[side]
    view.value = draw()
    return
  }
  stop ??= animate((dt) => frame((lastDt = dt)))
}
onBeforeUnmount(() => stop?.())
watch(() => props.lean, wake)

/** How far the finger has already pulled it along the way it will go. */
const ahead = (from: Point, way: Point) => Math.max(0, Math.min(0.6, (head.x.value - from.x) * way.x + (head.y.value - from.y) * way.y))

/** Seconds until a slide that starts now is at its first point. Negative when the finger has given it a start. */
const lead = (from: Point, way: Point) => (slides.length ? HURRY : -timeAt(ahead(from, way)))

function begin(slide: Slide) {
  streaks.push({
    from: slide.from,
    to: slide.from,
    age: 0,
    drops: Array.from({ length: Math.round(slide.length * 1.6) }, () => ({
      at: 0.2 + Math.random() * slide.length,
      side: (Math.random() - 0.5) * 0.5,
      size: 0.02 + Math.random() * 0.045,
    })),
  })
}

function launch(slide: Slide) {
  rest = { x: slide.from.x + slide.way.x * slide.length, y: slide.from.y + slide.way.y * slide.length }
  const next = { ...slide, t: 0, rate: 1, passed: 0 }
  if (slides.length) {
    const time = slides.reduce((sum, s) => sum + timeAt(s.length) - s.t, 0)
    for (const s of slides) s.rate = Math.max(1, time / HURRY)
  } else {
    next.t = timeAt(ahead(slide.from, slide.way))
    begin(next)
  }
  slides.push(next)
  wake()
}

/** Takes it back to `to`, for an undo. */
function recall(to: Point) {
  rest = to
  slides = []
  wake()
}

/** It throws itself against what is in its way and bounces off. */
function nudge(way: Point) {
  axis = way
  squash.velocity = 5
  head.x.velocity += way.x * 2.4
  head.y.velocity += way.y * 2.4
  wake()
}

/** It swallows something and is `fatter` from then on. */
function gulp(fatter = 0) {
  plump += fatter
  swell.velocity += 2.6
  wake()
}

/** Back to its size at once. */
function pop() {
  plump = 0
  swell.velocity = -9
  wake()
}

defineExpose({ lead, launch, recall, nudge, gulp, pop, at: () => point(head) })
</script>

<template>
  <g>
    <defs>
      <linearGradient id="goo" x1="0" y1="0" x2="1" y2="1">
        <stop stop-color="var(--a)" />
        <stop offset="1" stop-color="var(--b)" />
      </linearGradient>
      <linearGradient id="goo-rim" x1="0" y1="0" x2="0" y2="1">
        <stop stop-color="#fff" stop-opacity="0.65" />
        <stop offset="0.45" stop-color="#fff" stop-opacity="0" />
      </linearGradient>
    </defs>
    <g v-for="(streak, i) in view.streaks" :key="i" fill="var(--a)">
      <path :d="streak.d" :fill-opacity="0.45 * streak.left" />
      <circle v-for="(drop, k) in streak.drops" :key="k" :cx="drop.x" :cy="drop.y" :r="drop.r" fill-opacity="0.75" />
    </g>
    <g :transform="view.transform">
      <path :d="view.d" fill="#000" fill-opacity="0.3" transform="translate(0 0.07)" />
      <path :d="view.d" fill="url(#goo)" stroke="url(#goo-rim)" stroke-width="0.03" />
      <circle :cx="view.core.x" :cy="view.core.y" :r="0.2 * view.size" fill="var(--b)" fill-opacity="0.55" />
      <circle :cx="view.core.x + 0.03" :cy="view.core.y + 0.04" :r="0.12 * view.size" fill="var(--a)" fill-opacity="0.7" />
      <ellipse
        :cx="view.head.x - 0.15 * view.size"
        :cy="view.head.y - 0.19 * view.size"
        :rx="0.1 * view.size"
        :ry="0.055 * view.size"
        fill="#fff"
        fill-opacity="0.75"
        :transform="`rotate(-35 ${view.head.x - 0.15 * view.size} ${view.head.y - 0.19 * view.size})`"
      />
    </g>
  </g>
</template>
