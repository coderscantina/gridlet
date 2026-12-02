<script setup lang="ts">
import { shallowRef } from 'vue'
import type { Point } from '@/lib/curve'
import { sheetPath, sheets, spine } from '@/lib/flame'

/** The burning end of the line. The board moves it frame by frame, so only this component is drawn again. */
const paths = shallowRef<string[]>([])
/** How far the tail lags behind the head, in cells. It catches up by itself. */
let lag = 0
let time = 0

/** Cells a tail of any length stays within, however fast the head is. */
const LONGEST = 4.5
/** Share of the lag the tail makes up per second. */
const CATCH_UP = 0.975

/** `size` is 0 for no flame and 1 for a full one, `moved` how many cells the head went since the last frame. */
function burn(line: readonly Point[], size: number, moved: number, dt: number) {
  time += dt
  lag = Math.min(LONGEST, (lag + moved) * (1 - CATCH_UP) ** dt)
  if (size < 0.02 || !line.length) return void (paths.value = [])
  const middle = spine(line, lag, (0.35 + 0.45 * size) * (1 - lag / LONGEST / 2), time)
  paths.value = sheets.map((sheet) => sheetPath(middle, sheet, 0.45 + size * 0.55, time))
  return middle.at(-1)
}

function douse() {
  lag = 0
  paths.value = []
}

defineExpose({ burn, douse })
</script>

<template>
  <g class="pointer-events-none">
    <path v-for="(d, i) in paths" :key="i" :d="d" :fill="sheets[i]!.color" />
  </g>
</template>
