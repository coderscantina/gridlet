<script setup lang="ts">
import { PaintBrushIcon, PencilIcon, SparklesIcon } from '@heroicons/vue/16/solid'
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { feedback } from '@/core/feedback'
import { burst } from '@/core/particles'
import { prefersCalm } from '@/lib/motion'

const props = defineProps<{ reserve: number; spent: number; flawless: boolean; solved: boolean }>()
const { t } = useI18n()

/** Distance between drops in px. Close enough for the filter to join them into a string of beads. */
const PITCH = 10
const HEIGHT = 24
const FALL = 40
const FALL_MS = 560
const STAGGER_MS = 80

const svg = ref<SVGSVGElement>()
const icon = ref<HTMLElement>()
const beads = ref<SVGCircleElement[]>([])
/** The last bill, shown for a moment. The key lets two equal ones in a row both show. */
const bill = ref<{ key: number; drops: number } | null>(null)

const left = computed(() => Math.max(0, props.reserve - props.spent))
const width = computed(() => props.reserve * PITCH)
const status = computed(() => (props.flawless ? 'flawless' : left.value ? 'ink' : 'chalk'))
const label = computed(() => (status.value === 'flawless' ? t(props.solved ? 'win.flawless' : 'ink.flawless') : t(`ink.${status.value}`)))
const icons = { flawless: SparklesIcon, ink: PaintBrushIcon, chalk: PencilIcon }

const x = (drop: number) => (drop - 0.5) * PITCH

/** Used drops sag, pinch off and fall, the rest swings back. */
function drip(from: number, to: number) {
  for (let drop = from; drop > to; drop--) {
    const delay = (from - drop) * STAGGER_MS
    beads.value[drop - 1]?.animate(
      [
        { transform: 'none', opacity: 1, easing: 'cubic-bezier(0.3, 0, 0.6, 1)' },
        { offset: 0.38, transform: 'translateY(7px) scale(0.92, 1.3)', opacity: 1, easing: 'cubic-bezier(0.6, 0, 1, 0.7)' },
        { offset: 0.94, transform: `translateY(${FALL}px) scale(0.75, 1.35)`, opacity: 1 },
        { transform: `translateY(${FALL}px) scale(1.5, 0.2)`, opacity: 0 },
      ],
      { duration: FALL_MS, delay, fill: 'backwards' },
    )
    setTimeout(
      () =>
        burst(
          svg.value,
          { x: x(drop) / width.value, y: (HEIGHT / 2 + FALL) / HEIGHT },
          {
            shape: 'drop',
            colors: ['--a'],
            count: 6,
            size: [2, 4.5],
            life: [260, 480],
            speed: [40, 130],
            angle: -Math.PI / 2,
            spread: 2.2,
            gravity: 620,
          },
        ),
      delay + FALL_MS * 0.94,
    )
  }
  for (let drop = to; drop > 0; drop--)
    beads.value[drop - 1]?.animate(
      [{ transform: 'none' }, { transform: 'translateY(-3px)' }, { transform: 'translateY(1.5px)' }, { transform: 'none' }],
      { duration: 480, delay: FALL_MS * 0.38 + (to - drop) * 28, easing: 'ease-in-out' },
    )
}

watch(
  left,
  (now, was) => {
    if (now >= was) return
    feedback.drip(was - now)
    bill.value = { key: Date.now(), drops: was - now }
    if (prefersCalm()) return
    drip(was, now)
    if (!now)
      burst(
        svg.value,
        { x: 0.5, y: 0.5 },
        {
          shape: 'drop',
          colors: ['#d9d6d0', '#8d8a84'],
          count: 40,
          size: [1.5, 4],
          life: [500, 1100],
          speed: [20, 150],
          drag: 0.9,
          gravity: 60,
        },
      )
  },
  { flush: 'post' },
)

watch(
  () => props.flawless,
  (now) =>
    !now &&
    burst(
      icon.value,
      { x: 0.5, y: 0.5 },
      { shape: 'star', colors: ['--a', '--b'], count: 9, size: [5, 10], life: [450, 800], speed: [40, 150], gravity: 320, drag: 0.5 },
    ),
)
</script>

<template>
  <div class="flex h-6 items-center justify-between gap-4 text-sm font-semibold">
    <p ref="icon" class="transition-colors duration-500" :class="left ? 'text-(--a)' : 'text-muted'">
      <Transition
        mode="out-in"
        enter-from-class="translate-y-1.5 opacity-0"
        enter-active-class="transition duration-250 ease-out"
        leave-to-class="-translate-y-1.5 opacity-0"
        leave-active-class="transition duration-120 ease-in"
      >
        <span :key="label" class="flex items-center gap-1.5">
          <component :is="icons[status]" class="size-4" aria-hidden="true" />
          {{ label }}
        </span>
      </Transition>
    </p>
    <div class="relative flex items-center gap-2.5">
      <span v-if="bill" :key="bill.key" class="animate-bill text-fg tabular-nums" aria-hidden="true">−{{ bill.drops }}</span>
      <svg
        ref="svg"
        :viewBox="`0 0 ${width} ${HEIGHT}`"
        :width="width"
        :height="HEIGHT"
        class="overflow-visible"
        role="img"
        :aria-label="t('ink.left', { left, reserve })"
      >
        <defs>
          <filter
            id="ink-goo"
            filterUnits="userSpaceOnUse"
            x="-8"
            y="-8"
            :width="width + 16"
            :height="HEIGHT + FALL + 16"
            color-interpolation-filters="sRGB"
          >
            <feGaussianBlur stdDeviation="1.3" />
            <feColorMatrix values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 20 -8" />
          </filter>
        </defs>
        <circle v-for="drop in reserve" :key="`s${drop}`" :cx="x(drop)" :cy="HEIGHT / 2" r="1.75" class="fill-fg/20" />
        <g filter="url(#ink-goo)">
          <circle
            v-for="drop in reserve"
            :key="drop"
            ref="beads"
            :cx="x(drop)"
            :cy="HEIGHT / 2"
            r="4.1"
            data-anim
            class="fill-(--a)"
            :class="drop > left && 'opacity-0'"
          />
        </g>
      </svg>
    </div>
  </div>
</template>
