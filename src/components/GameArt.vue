<script setup lang="ts">
import type { GameId } from '@/core/registry'
import { outline } from '@/lib/outline'
import BirdMark from './BirdMark.vue'

/** A small, static drawing of each puzzle, so a game reads at a glance without an icon tile. */
defineProps<{ game: GameId }>()

const cells = Array.from({ length: 25 }, (_, i) => ({ x: (i % 5) + 0.5, y: Math.floor(i / 5) + 0.5 }))
const trail = '0.5,0.5 2.5,0.5 2.5,1.5 0.5,1.5 0.5,3.5 1.5,3.5 1.5,2.5 3.5,2.5 3.5,0.5 4.5,0.5 4.5,4.5 0.5,4.5'
const trailStops = [
  { x: 0.5, y: 0.5, n: 1 },
  { x: 1.5, y: 2.5, n: 2 },
  { x: 4.5, y: 0.5, n: 3 },
  { x: 0.5, y: 4.5, n: 4 },
]
const plots = [
  { x: 0, y: 0, w: 3, h: 2, n: 6, tone: 'var(--color-raised)' },
  { x: 3, y: 0, w: 2, h: 3, n: 6, tone: 'var(--a)' },
  { x: 0, y: 2, w: 1, h: 3, n: 3, tone: 'var(--a)' },
  { x: 1, y: 2, w: 2, h: 2, n: 4, tone: 'var(--color-raised)' },
  { x: 1, y: 4, w: 4, h: 1, n: 4, tone: 'var(--color-raised)' },
  { x: 3, y: 3, w: 2, h: 1, n: 2, tone: 'var(--color-raised)' },
]
const letters = 'PLANTSEOILREDTMOLEAFTSTEM'
/** Spells SEED around a bend. */
const weave = '0.5,1.5 1.5,1.5 1.5,2.5 2.5,2.5'
const word = [5, 6, 11, 12]
/** A full board: two neighbouring 2s about to fuse, with a ×2 waiting beside them. */
const fuse = [4, 8, 16, 32, 64, 2, 2, 0, 8, 128, 16, 4, 8, 16, 64, 8, 32, 4, 2, 2, 64, 16, 8, 4, 32].map((n, i) => ({
  x: i % 5,
  y: Math.floor(i / 5),
  n,
  hot: i === 5 || i === 6,
}))
/** The puck has slid right and picked up a star on the way. */
const glideWalls = [3, 6, 14, 20]
const star = Array.from({ length: 10 }, (_, i) => {
  const r = i % 2 ? 0.16 : 0.36
  return `${2.5 + r * Math.sin((i * Math.PI) / 5)},${4.52 - r * Math.cos((i * Math.PI) / 5)}`
}).join(' ')
const areasOf = (map: string, inset: number) =>
  [...new Set(map)].map((id) =>
    outline(
      cells.flatMap((_, i) => (map[i] === id ? [[Math.floor(i / 5), i % 5] as const] : [])),
      inset,
      0.2,
    ),
  )
const perchAreas = areasOf('aaabbcabbbccdbecdddeccdee', 0.05)
const birds = [
  { x: 1, y: 0 },
  { x: 3, y: 1 },
  { x: 0, y: 2 },
  { x: 2, y: 3 },
  { x: 4, y: 4 },
]
/** Suns and moons on a sky that melts together, with a sign of each kind. */
const duskSkies = [
  {
    sun: true,
    cells: [
      [0, 1],
      [1, 1],
      [1, 2],
    ],
  },
  {
    sun: false,
    cells: [
      [0, 2],
      [0, 3],
      [1, 3],
    ],
  },
  {
    sun: true,
    cells: [
      [2, 3],
      [3, 3],
    ],
  },
  {
    sun: false,
    cells: [
      [3, 1],
      [3, 2],
      [2, 1],
    ],
  },
].map(({ sun, cells }) => ({ sun, cells, path: outline(cells as [number, number][], 0.05, 0.2) }))
/** Balloons between printed numbers. No number twice in a row or column. */
const floatDigits = [
  [3, 0, 0, 1, 5],
  [0, 5, 0, 0, 2],
  [1, 2, 0, 5, 0],
  [0, 0, 1, 3, 0],
  [5, 0, 4, 0, 0],
].flatMap((row, y) => row.map((digit, x) => ({ x, y, digit, balloon: [3, 5].includes(digit) })))
const packPieces = areasOf('aaabbcadbbcdddbcceeecceee', 0.05)
</script>

<template>
  <svg viewBox="-0.2 -0.2 5.4 5.4" class="block" aria-hidden="true">
    <template v-if="game === 'trail'">
      <rect
        v-for="(c, i) in cells"
        :key="i"
        :x="c.x - 0.44"
        :y="c.y - 0.44"
        width="0.88"
        height="0.88"
        rx="0.16"
        fill="var(--color-raised)"
      />
      <polyline :points="trail" fill="none" stroke="var(--a)" stroke-width="0.34" stroke-linecap="round" stroke-linejoin="round" />
      <g v-for="s in trailStops" :key="s.n">
        <circle :cx="s.x" :cy="s.y" r="0.3" fill="var(--color-ink)" stroke="var(--a)" stroke-width="0.06" />
        <text
          :x="s.x"
          :y="s.y"
          dy="0.11"
          text-anchor="middle"
          font-size="0.32"
          font-weight="800"
          fill="var(--color-fg)"
          class="font-display"
        >
          {{ s.n }}
        </text>
      </g>
    </template>

    <template v-else-if="game === 'plots'">
      <g v-for="(p, i) in plots" :key="i">
        <rect
          :x="p.x + 0.06"
          :y="p.y + 0.06"
          :width="p.w - 0.12"
          :height="p.h - 0.12"
          rx="0.2"
          :fill="p.tone"
          :fill-opacity="p.tone === 'var(--a)' ? 0.9 : 1"
        />
        <text
          :x="p.x + p.w / 2"
          :y="p.y + p.h / 2"
          dy="0.13"
          text-anchor="middle"
          font-size="0.4"
          font-weight="800"
          :fill="p.tone === 'var(--a)' ? 'var(--color-ink)' : 'var(--color-fg)'"
          class="font-display"
        >
          {{ p.n }}
        </text>
      </g>
    </template>

    <template v-else-if="game === 'fuse'">
      <g v-for="(f, i) in fuse" :key="`f${i}`">
        <template v-if="f.n">
          <rect :x="f.x + 0.06" :y="f.y + 0.06" width="0.88" height="0.88" rx="0.16" :fill="f.hot ? 'var(--a)' : 'var(--color-raised)'" />
          <text
            :x="f.x + 0.5"
            :y="f.y + 0.5"
            dy="0.12"
            text-anchor="middle"
            :font-size="f.n > 99 ? 0.28 : 0.36"
            font-weight="800"
            :fill="f.hot ? 'var(--color-ink)' : 'var(--color-fg)'"
            class="font-display"
          >
            {{ f.n }}
          </text>
        </template>
        <template v-else>
          <circle :cx="f.x + 0.5" :cy="f.y + 0.5" r="0.38" fill="var(--color-ink)" stroke="var(--color-fg)" stroke-width="0.06" />
          <text
            :x="f.x + 0.5"
            :y="f.y + 0.5"
            dy="0.1"
            text-anchor="middle"
            font-size="0.28"
            font-weight="800"
            fill="var(--color-fg)"
            class="font-display"
          >
            ×2
          </text>
        </template>
      </g>
    </template>

    <template v-else-if="game === 'glide'">
      <rect
        v-for="(c, i) in cells"
        :key="i"
        :x="c.x - 0.44"
        :y="c.y - 0.44"
        width="0.88"
        height="0.88"
        rx="0.16"
        :fill="glideWalls.includes(i) ? 'color-mix(in oklab, var(--color-fg) 50%, transparent)' : 'var(--color-raised)'"
      />
      <line x1="0.5" y1="2.5" x2="3.5" y2="2.5" stroke="var(--a)" stroke-opacity="0.35" stroke-width="0.5" stroke-linecap="round" />
      <circle cx="3.5" cy="2.5" r="0.4" fill="var(--a)" />
      <circle cx="3.5" cy="2.5" r="0.2" fill="none" stroke="var(--color-ink)" stroke-opacity="0.45" stroke-width="0.07" />
      <polygon :points="star" fill="#facc15" />
    </template>

    <template v-else-if="game === 'perch'">
      <path
        v-for="(d, i) in perchAreas"
        :key="i"
        :d="d"
        :fill="['var(--a)', 'var(--color-fg)', 'var(--b)', 'var(--color-muted)', 'var(--color-raised)'][i]"
        :fill-opacity="[0.4, 0.14, 0.35, 0.4, 1][i]"
      />
      <BirdMark
        v-for="bird in birds"
        :key="bird.x"
        :x="bird.x + 0.02"
        :y="bird.y + 0.02"
        width="0.96"
        height="0.96"
        style="color: var(--a)"
      />
    </template>

    <template v-else-if="game === 'pack'">
      <path
        v-for="(d, i) in packPieces"
        :key="i"
        :d="d"
        :fill="['var(--a)', 'var(--color-raised)', 'var(--color-raised)', 'var(--b)', 'var(--color-raised)'][i]"
      />
    </template>

    <template v-else-if="game === 'dusk'">
      <rect
        v-for="(c, i) in cells"
        :key="i"
        :x="c.x - 0.44"
        :y="c.y - 0.44"
        width="0.88"
        height="0.88"
        rx="0.16"
        fill="var(--color-raised)"
      />
      <template v-for="(sky, i) in duskSkies" :key="`s${i}`">
        <path :d="sky.path" :fill="sky.sun ? 'var(--b)' : 'var(--a)'" fill-opacity="0.35" />
        <g v-for="[row, col] in sky.cells" :key="`${row}${col}`" :transform="`translate(${col! + 0.5} ${row! + 0.5})`">
          <g v-if="sky.sun" fill="var(--b)" stroke="var(--b)" stroke-width="0.08" stroke-linecap="round">
            <circle r="0.15" />
            <path v-for="k in 8" :key="k" d="M0-.23V-.31" :transform="`rotate(${k * 45})`" />
          </g>
          <path v-else d="M.02-.29A.28.28 0 1 0 .29 .06A.22.22 0 0 1 .02-.29Z" fill="var(--a)" />
        </g>
      </template>
    </template>

    <template v-else-if="game === 'float'">
      <g v-for="{ x, y, digit, balloon } in floatDigits" :key="`${x}${y}`" :transform="`translate(${x + 0.5} ${y + 0.5})`">
        <rect x="-0.44" y="-0.44" width="0.88" height="0.88" rx="0.16" fill="var(--color-raised)" />
        <g v-if="balloon" :fill="digit === 5 ? 'var(--a)' : 'var(--b)'">
          <path d="M0 .38 .09 .52H-.09Z" />
          <path d="M0 .42C-.2 .4-.46 .18-.46-.06-.46-.3-.26-.48 0-.48S.46-.3 .46-.06C.46 .18 .2 .4 0 .42Z" />
          <ellipse cx="-0.22" cy="-0.28" rx="0.1" ry="0.055" transform="rotate(-42 -0.22 -0.28)" fill="#fff" fill-opacity="0.8" />
        </g>
        <text
          v-if="digit"
          y="0.14"
          text-anchor="middle"
          font-size="0.44"
          font-weight="800"
          :fill="balloon ? 'var(--color-ink)' : 'var(--color-muted)'"
          class="font-display"
        >
          {{ digit }}
        </text>
      </g>
    </template>

    <template v-else>
      <rect
        v-for="(c, i) in cells"
        :key="i"
        :x="c.x - 0.44"
        :y="c.y - 0.44"
        width="0.88"
        height="0.88"
        rx="0.16"
        fill="var(--color-raised)"
      />
      <polyline :points="weave" fill="none" stroke="var(--a)" stroke-width="0.62" stroke-linecap="round" stroke-linejoin="round" />
      <text
        v-for="(c, i) in cells"
        :key="`l${i}`"
        :x="c.x"
        :y="c.y"
        dy="0.14"
        text-anchor="middle"
        font-size="0.4"
        font-weight="800"
        :fill="word.includes(i) ? 'var(--color-ink)' : 'var(--color-muted)'"
        class="font-display"
      >
        {{ letters[i] }}
      </text>
    </template>
  </svg>
</template>
