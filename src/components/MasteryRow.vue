<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { RANKS } from '@/core/journey'
import type { Game } from '@/core/registry'
import { useRun } from '@/core/run'
import GameArt from './GameArt.vue'

const props = defineProps<{ game: Game }>()
const { t } = useI18n()
const run = useRun()
const mastery = computed(() => run.mastery(props.game.id))
</script>

<template>
  <li
    class="flex items-center gap-3 rounded-2xl bg-surface p-3 pr-4 ring-1 ring-line"
    :style="{ '--a': game.accent[0], '--b': game.accent[1] }"
  >
    <GameArt :game="game.id" class="size-13 shrink-0" :class="!mastery.level && 'opacity-50 grayscale'" />
    <div class="min-w-0 flex-1">
      <p class="flex items-baseline justify-between gap-2">
        <span class="font-display text-lg leading-tight font-bold">{{ t(`games.${game.id}.name`) }}</span>
        <span v-if="mastery.rank" class="truncate text-sm font-semibold text-(--a)">{{ t(`mastery.ranks.${mastery.rank}`) }}</span>
      </p>
      <div class="mt-2 flex gap-1" aria-hidden="true">
        <span v-for="n in RANKS" :key="n" class="h-1.5 flex-1 overflow-hidden rounded-full bg-raised">
          <span
            class="block h-full rounded-full bg-linear-to-r from-(--a) to-(--b)"
            :style="{
              width: n <= mastery.level ? '100%' : n === mastery.level + 1 ? `${(mastery.next!.have / mastery.next!.need) * 100}%` : 0,
            }"
          />
        </span>
      </div>
      <p class="mt-1.5 text-sm text-muted">
        {{ mastery.next ? t(`mastery.next.${mastery.next.key}`, { have: mastery.next.have, need: mastery.next.need }) : t('mastery.done') }}
      </p>
    </div>
  </li>
</template>
