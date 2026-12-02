<script setup lang="ts">
import type { GameId } from '@/core/registry'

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
          <rect
            :x="f.x + 0.2"
            :y="f.y + 0.2"
            width="0.6"
            height="0.6"
            rx="0.1"
            :transform="`rotate(45 ${f.x + 0.5} ${f.y + 0.5})`"
            fill="none"
            stroke="var(--b)"
            stroke-width="0.07"
          />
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
