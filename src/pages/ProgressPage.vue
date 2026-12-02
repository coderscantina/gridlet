<script setup lang="ts">
import { computed, provide } from 'vue'
import { useI18n } from 'vue-i18n'
import { FlawlessEmblem, SharpEmblem, SmoothEmblem, NailedEmblem, BrilliantEmblem, GotItEmblem, stillEmblems } from '@/components/emblems'
import MasteryRow from '@/components/MasteryRow.vue'
import MonthCalendar from '@/components/MonthCalendar.vue'
import PageHeader from '@/components/PageHeader.vue'
import type { Feat } from '@/core/journey'
import { games } from '@/core/registry'
import { useRun } from '@/core/run'

const { t } = useI18n()
const { feats } = useRun()
provide(stillEmblems, true)

const emblems = {
  flawless: FlawlessEmblem,
  hard: SharpEmblem,
  cleanDay: SmoothEmblem,
  everyGame: NailedEmblem,
  streak: BrilliantEmblem,
  month: GotItEmblem,
} satisfies Record<Feat, unknown>
const earned = computed(() => feats.value.filter(({ have, need }) => have >= need).length)
</script>

<template>
  <div class="relative min-h-dvh overflow-x-clip" style="--a: #5eead4; --b: #c084fc">
    <div
      class="pointer-events-none absolute -top-40 left-1/2 h-96 w-[60rem] -translate-x-1/2 rounded-full bg-linear-to-r from-(--a)/12 via-(--b)/12 to-flame/10 blur-3xl"
    />
    <div class="relative mx-auto max-w-5xl px-4 pt-[env(safe-area-inset-top)] pb-[max(3rem,env(safe-area-inset-bottom))] sm:px-6">
      <PageHeader :title="t('progress.title')" :back="{ name: 'home' }" :back-label="t('play.back')" />

      <div class="mt-2 grid gap-10 lg:grid-cols-[26rem_1fr] lg:items-start">
        <div>
          <MonthCalendar data-shot="progress-calendar" />
          <p class="mt-3 text-sm leading-relaxed text-muted">{{ t('progress.calendarHint') }}</p>
        </div>

        <div class="grid gap-10">
          <section data-shot="progress-mastery">
            <h2 class="font-display text-xl font-bold tracking-tight">{{ t('mastery.title') }}</h2>
            <ul class="mt-4 grid gap-2 sm:grid-cols-2">
              <MasteryRow v-for="game in games" :key="game.id" :game="game" />
            </ul>
          </section>

          <section data-shot="progress-emblems">
            <div class="flex items-baseline justify-between gap-3">
              <h2 class="font-display text-xl font-bold tracking-tight">{{ t('feats.title') }}</h2>
              <p class="text-sm font-semibold text-muted tabular-nums">{{ earned }}/{{ feats.length }}</p>
            </div>
            <ul class="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3">
              <li
                v-for="feat in feats"
                :key="feat.key"
                class="flex flex-col items-center rounded-2xl bg-surface p-4 text-center ring-1 ring-line"
              >
                <component :is="emblems[feat.key]" class="w-16" :class="feat.have < feat.need && 'opacity-25 grayscale'" />
                <p class="mt-4 font-display font-bold">{{ t(`feats.${feat.key}.name`) }}</p>
                <p class="mt-0.5 flex-1 text-sm leading-snug text-muted">{{ t(`feats.${feat.key}.how`) }}</p>
                <p v-if="feat.have < feat.need && feat.need > 1" class="mt-2 text-sm font-semibold tabular-nums">
                  {{ feat.have }}/{{ feat.need }}
                </p>
              </li>
            </ul>
          </section>
        </div>
      </div>
    </div>
  </div>
</template>
