<script setup lang="ts">
import { CheckIcon } from '@heroicons/vue/16/solid'
import { computed } from 'vue'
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

const days = computed(() => {
  const format = new Intl.DateTimeFormat(locale.value, { weekday: 'narrow', timeZone: 'UTC' })
  return weekOf(props.today).map((key) => ({
    key,
    label: format.format(new Date(`${key}T12:00:00Z`)),
    level: props.level(key),
    covered: props.covered?.includes(key),
    today: key === props.today,
    future: key > props.today,
  }))
})
</script>

<template>
  <ol class="grid grid-cols-7 gap-2">
    <li v-for="(day, i) in days" :key="day.key" class="flex flex-col items-center gap-1.5">
      <span class="text-xs font-semibold" :class="day.today ? 'text-fg' : 'text-muted'">{{ day.label }}</span>
      <span
        class="relative grid aspect-square w-full max-w-10 place-items-center overflow-hidden rounded-xl ring-1"
        :class="[day.today ? 'ring-fg/60' : 'ring-line', day.future ? 'bg-transparent' : 'bg-raised']"
      >
        <span
          class="absolute inset-x-0 bottom-0 bg-linear-to-t from-(--a) to-(--b) transition-[height] duration-700 ease-out"
          :style="{ height: `${day.level * 100}%`, transitionDelay: `${i * 60}ms` }"
        />
        <CheckIcon v-if="day.level >= 1" class="relative size-4 animate-pop text-ink [animation-delay:500ms]" />
        <SnowflakeMark v-else-if="day.covered" class="relative size-4 text-frost" />
      </span>
    </li>
  </ol>
</template>
