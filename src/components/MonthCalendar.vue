<script setup lang="ts">
import { ChevronLeftIcon, ChevronRightIcon } from '@heroicons/vue/24/outline'
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { Button } from '@/components/ui/button'
import { isFlawless } from '@/core/journey'
import { useProgress } from '@/core/progress'
import { useRotation } from '@/core/rotation'
import { addDays, daysOf, LAUNCH_DAY, weekdayOf, weekOf } from '@/lib/dates'
import DaySeal from './DaySeal.vue'
import SnowflakeMark from './SnowflakeMark.vue'

/** Every day since the first daily. Days that were missed can be played from here. */
const { t, locale } = useI18n()
const progress = useProgress()
const { level } = useRotation()

const month = ref(progress.today.slice(0, 7))
const format = (options: Intl.DateTimeFormatOptions, day: string) =>
  new Intl.DateTimeFormat(locale.value, { ...options, timeZone: 'UTC' }).format(new Date(`${day}T12:00:00Z`))

const weekdays = computed(() => weekOf(progress.today).map((day) => format({ weekday: 'narrow' }, day)))
const days = computed(() =>
  daysOf(month.value).map((day) => {
    const results = progress.days.value.get(day) ?? []
    return {
      day,
      number: Number(day.slice(8)),
      level: level(day),
      flawless: level(day) >= 1 && results.every(isFlawless),
      covered: progress.overallStreak.value.covered.includes(day),
      open: day >= LAUNCH_DAY && day <= progress.today,
    }
  }),
)
const full = computed(() => days.value.filter((d) => d.level >= 1).length)
const move = (by: -1 | 1) => (month.value = (by < 0 ? addDays(`${month.value}-01`, -1) : addDays(days.value.at(-1)!.day, 1)).slice(0, 7))
</script>

<template>
  <section class="rounded-2xl bg-surface p-4 ring-1 ring-line sm:p-5">
    <div class="flex items-center gap-1">
      <div class="flex-1">
        <h2 class="font-display text-xl font-bold tracking-tight">{{ format({ month: 'long', year: 'numeric' }, `${month}-01`) }}</h2>
        <p class="text-sm text-muted">{{ t('progress.monthDone', { done: full, total: days.length }) }}</p>
      </div>
      <Button
        variant="ghost"
        size="icon"
        :aria-label="t('progress.monthBefore')"
        :disabled="month <= LAUNCH_DAY.slice(0, 7)"
        @click="move(-1)"
      >
        <ChevronLeftIcon />
      </Button>
      <Button
        variant="ghost"
        size="icon"
        :aria-label="t('progress.monthAfter')"
        :disabled="month >= progress.today.slice(0, 7)"
        @click="move(1)"
      >
        <ChevronRightIcon />
      </Button>
    </div>

    <div class="mt-4 grid grid-cols-7 gap-1 text-center text-xs font-semibold text-muted" aria-hidden="true">
      <span v-for="(label, i) in weekdays" :key="i">{{ label }}</span>
    </div>
    <ol class="mt-2 grid grid-cols-7 gap-1 sm:gap-1.5">
      <li v-for="d in days" :key="d.day" :style="{ gridColumnStart: d.number === 1 ? weekdayOf(d.day) + 1 : undefined }">
        <component
          :is="d.open ? 'RouterLink' : 'span'"
          :to="d.open ? { name: 'day', params: { day: d.day === progress.today ? undefined : d.day } } : undefined"
          class="flex flex-col items-center gap-1 rounded-xl px-1 pt-1.5 pb-1 outline-none focus-visible:ring-1 focus-visible:ring-fg/70"
          :class="[d.open ? 'transition hover:bg-raised/60' : 'opacity-35', d.day === progress.today && 'ring-1 ring-fg/60']"
          :aria-label="t('progress.day', { date: format({ month: 'long', day: 'numeric' }, d.day), percent: Math.round(d.level * 100) })"
        >
          <span class="relative grid w-full max-w-9 place-items-center">
            <DaySeal v-if="d.open" :day="d.day" :level="d.level" :flawless="d.flawless" class="w-full" />
            <span v-else class="grid aspect-square w-full place-items-center"><span class="size-1.5 rounded-full bg-line" /></span>
            <SnowflakeMark v-if="d.covered && !d.level" class="absolute size-5 text-frost" />
          </span>
          <span class="text-xs tabular-nums" :class="d.day === progress.today ? 'font-bold' : 'text-muted'">{{ d.number }}</span>
        </component>
      </li>
    </ol>
  </section>
</template>
