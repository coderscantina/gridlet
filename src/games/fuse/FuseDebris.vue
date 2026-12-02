<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, useTemplateRef } from 'vue'
import { feedback } from '@/core/feedback'
import { shade } from '@/core/gridPointer'
import { colOf, rowOf } from '@/lib/grid'
import { animate } from '@/lib/motion'
import { load, SIDE, simulate } from './debris'
import { colorOf, fontOf } from './look'
import { isTile } from './rules'

/** `cells` is the board as it was at the start. */
const props = defineProps<{ cells: readonly number[]; size: number }>()
const emit = defineEmits<{ out: [color: string] }>()

/** Seconds between the first and the last piece that comes out. */
const SPREAD = 0.55
/** A pile landing makes one clatter, not twenty at once. */
const CLATTER_MS = 35

const pieces = computed(() => props.cells.filter((value) => value !== 0))
const flying = ref(false)
const els = useTemplateRef<HTMLElement[]>('els')
let stop: (() => void) | null = null
onBeforeUnmount(() => stop?.())

/** Throws every piece the board started with out of `cell`. They stay on the board as a pile. */
async function release(cell: number) {
  flying.value = true
  await nextTick()
  const chunks = load(pieces.value.length, colOf(cell, props.size) + 0.5, rowOf(cell, props.size) + 0.5, SPREAD)
  let quiet = 0
  const run = simulate(
    chunks,
    props.size,
    (speed) => {
      if (performance.now() < quiet) return
      quiet = performance.now() + CLATTER_MS
      feedback.clack(Math.min(1, speed / 14))
    },
    (i) => {
      feedback.plop(i)
      emit('out', isTile(pieces.value[i]!) ? colorOf(pieces.value[i]!) : '#f3f0ea')
    },
  )
  stop = animate((dt) => {
    const moving = run(dt)
    chunks.forEach((c, i) => {
      const el = els.value?.[i]
      if (!el) return
      // Squeezed through the opening, and whole again a moment later.
      const grown = Math.min(1, Math.max(0, -c.wait) / 0.1)
      el.style.visibility = c.wait < 0 ? 'visible' : 'hidden'
      if (c.wait < 0) c.wait -= dt
      el.style.transform = `translate(${c.x * 100}%, ${c.y * 100}%) translate(-50%, -50%) rotate(${c.turn}rad) scale(${0.45 + grown * 0.55})`
    })
    return moving
  })
}

defineExpose({ release })
</script>

<template>
  <div v-if="flying" class="pointer-events-none absolute inset-0 z-10" aria-hidden="true">
    <div
      v-for="(value, i) in pieces"
      :key="i"
      ref="els"
      class="invisible absolute top-0 left-0 grid place-items-center will-change-transform"
      :style="{ width: `${100 / size}%`, height: `${100 / size}%` }"
    >
      <div
        class="grid place-items-center rounded-lg font-display leading-none font-extrabold tabular-nums"
        :class="!isTile(value) && 'border-2 border-dashed border-muted/60 bg-ink text-fg'"
        :style="{
          width: `${SIDE * 100}%`,
          height: `${SIDE * 100}%`,
          ...(isTile(value) && {
            color: colorOf(value),
            background: shade(colorOf(value), 'var(--color-raised)', 0.62),
            boxShadow: `inset 0 0 0 1.5px color-mix(in oklch, ${colorOf(value)} 75%, transparent)`,
          }),
        }"
      >
        <span :style="{ fontSize: `calc(${fontOf(value, size)} * 0.72)` }">{{ isTile(value) ? value : `×${-value}` }}</span>
      </div>
    </div>
  </div>
</template>
