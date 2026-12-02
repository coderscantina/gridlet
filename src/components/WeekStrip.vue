<script setup lang="ts">
import { computed, useId } from 'vue'
import { useI18n } from 'vue-i18n'
import { weekOf } from '@/lib/dates'
import SnowflakeMark from './SnowflakeMark.vue'

const props = defineProps<{
  today: string
  /** 0..1 per day: share of the day's goal that was met. */
  level: (day: string) => number
  /** Missed days that a freeze covered. */
  covered?: string[]
}>()

const { locale } = useI18n()
const id = useId()

/** Tiles are drawn on 40 by 40. A wave is as long as a tile, so moving it by one looks endless. */
const SIZE = 40
const wave = (height: number) => `M-40 0q10 ${-height} 20 0t20 0 20 0 20 0 20 0 20 0`
const front = wave(3.6)
const back = wave(-4.4)
const body = `V${SIZE * 1.5}H-40Z`

const days = computed(() => {
  const format = new Intl.DateTimeFormat(locale.value, { weekday: 'narrow', timeZone: 'UTC' })
  return weekOf(props.today).map((key) => {
    const level = props.level(key)
    return {
      key,
      label: format.format(new Date(`${key}T12:00:00Z`)),
      level,
      full: level >= 1,
      /** The surface of a full day is out of sight. */
      surface: level >= 1 ? -4 : SIZE * (1 - level),
      covered: props.covered?.includes(key),
      today: key === props.today,
      future: key > props.today,
    }
  })
})
</script>

<template>
  <ol class="grid grid-cols-7 gap-2">
    <li v-for="(day, i) in days" :key="day.key" class="flex flex-col items-center gap-1.5" :style="{ '--delay': `${i * 70}ms` }">
      <span class="text-xs font-semibold" :class="day.today ? 'text-fg' : 'text-muted'">{{ day.label }}</span>
      <span
        class="relative grid aspect-square w-full max-w-10 place-items-center overflow-hidden rounded-xl"
        :class="!day.future && 'bg-raised'"
      >
        <svg v-if="day.level" :viewBox="`0 0 ${SIZE} ${SIZE}`" class="absolute inset-0 size-full" aria-hidden="true">
          <defs>
            <linearGradient :id="`${id}${i}`" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" :y2="Math.min(SIZE, SIZE - day.surface)">
              <stop stop-color="var(--b)" />
              <stop offset="1" stop-color="var(--a)" />
            </linearGradient>
          </defs>
          <g class="animate-pour [animation-delay:var(--delay)]">
            <g class="transition-transform duration-900 ease-spill" :style="{ transform: `translateY(${day.surface}px)` }">
              <path
                v-if="!day.full"
                :d="back + body"
                class="animate-drift opacity-45 [animation-direction:reverse] [animation-duration:4.6s]"
                :fill="`url(#${id}${i})`"
              />
              <g :class="!day.full && 'animate-drift'">
                <path :d="front + body" :fill="`url(#${id}${i})`" />
                <path v-if="!day.full" :d="front" fill="none" stroke="#fff" stroke-opacity="0.6" stroke-width="1.2" />
              </g>
            </g>
          </g>
        </svg>
        <template v-if="day.full">
          <span
            class="absolute inset-0 animate-rise bg-radial-[at_30%_0%] from-white/55 to-transparent to-65% [animation-delay:calc(var(--delay)+400ms)]"
          />
          <span
            v-if="day.today"
            class="absolute inset-y-0 -left-1/2 w-2/5 animate-glint bg-linear-to-r from-transparent via-white/60 to-transparent [animation-delay:calc(var(--delay)+900ms)]"
          />
          <svg
            viewBox="0 0 16 16"
            class="relative size-1/2 animate-pop [animation-delay:calc(var(--delay)+500ms)]"
            fill="none"
            aria-hidden="true"
          >
            <path d="m3.2 8.6 3.2 3.2 6.4-7.2" class="stroke-ink" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" />
          </svg>
        </template>
        <SnowflakeMark v-else-if="day.covered" class="relative size-4 text-frost" />
        <span
          class="absolute inset-0 rounded-[inherit]"
          :class="[
            day.full
              ? 'shadow-[inset_0_1px_0_rgb(255_255_255/0.55),inset_0_0_0_1px_rgb(255_255_255/0.18),inset_0_-3px_5px_rgb(0_0_0/0.16)]'
              : day.today
                ? 'inset-ring inset-ring-fg/60'
                : 'inset-ring inset-ring-line',
          ]"
        />
      </span>
    </li>
  </ol>
</template>
