<script setup lang="ts">
import { LightBulbIcon, PaintBrushIcon, SparklesIcon } from '@heroicons/vue/16/solid'
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { Button } from '@/components/ui/button'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { useOutbox } from '@/core/outbox'
import { useFriends, useLeaderboard } from '@/core/queries'
import type { GameId } from '@/core/registry'
import { formatTime } from '@/lib/utils'

const props = defineProps<{ game: GameId; day: string }>()
const { t } = useI18n()
const outbox = useOutbox()

const waiting = computed(() => outbox.isWaiting(props.game, props.day))
/** Asks only once the player's own result has arrived, so they never see a board without themselves. */
const { data, isError, refetch } = useLeaderboard(props.game, props.day, () => !waiting.value)

/** Friends first, for players who have some. */
const { data: friends } = useFriends(() => props.day)
const hasFriends = computed(() => (friends.value?.length ?? 0) > 1)
const picked = ref<'friends' | 'all'>('friends')
const scope = computed(() => (hasFriends.value ? picked.value : 'all'))
const among = computed(() =>
  (friends.value ?? [])
    .flatMap(({ name, you, results }) => (results[props.game] ? [{ ...results[props.game]!, name, you }] : []))
    .sort((a, b) => a.rank - b.rank),
)

const rows = computed(() => {
  if (scope.value === 'friends') return among.value
  if (!data.value) return []
  const { top, you } = data.value
  return you && !top.some((e) => e.you) ? [...top, you] : top
})
const failed = computed(() => !data.value && (isError.value || waiting.value))

async function retry() {
  await outbox.flush()
  if (!waiting.value) await refetch()
}
</script>

<template>
  <section class="rounded-2xl bg-ink/60 p-4 text-left ring-1 ring-line">
    <div class="flex items-baseline justify-between gap-3">
      <h3 class="font-display text-lg font-bold">{{ t('leaderboard.title') }}</h3>
      <p v-if="scope === 'all' && data?.you" class="text-sm font-semibold text-muted tabular-nums">
        {{ t('leaderboard.rank', { rank: data.you.rank, players: data.players }) }}
      </p>
    </div>

    <ToggleGroup v-if="hasFriends" v-model="picked" class="mt-3 mb-1">
      <ToggleGroupItem value="friends">{{ t('friends.title') }}</ToggleGroupItem>
      <ToggleGroupItem value="all">{{ t('leaderboard.everyone') }}</ToggleGroupItem>
    </ToggleGroup>

    <div v-if="failed" class="mt-2 flex items-center justify-between gap-3">
      <p class="text-sm text-muted">{{ waiting ? t('leaderboard.waiting') : t('leaderboard.failed') }}</p>
      <Button variant="ghost" size="sm" @click="retry">{{ t('common.retry') }}</Button>
    </div>

    <ol v-else-if="data" class="mt-2">
      <li
        v-for="(entry, i) in rows"
        :key="entry.rank"
        class="-mx-2 flex h-9 items-center gap-3 rounded-lg px-2 tabular-nums"
        :class="[
          entry.you && 'bg-(--a)/20 font-semibold ring-1 ring-(--a)/45 ring-inset',
          i > 0 && entry.rank > rows[i - 1]!.rank + 1 && 'mt-2',
        ]"
        :aria-current="entry.you || undefined"
      >
        <span class="w-6 shrink-0 text-right font-display font-bold" :class="entry.rank <= 3 ? 'text-(--a)' : 'text-muted'">{{
          entry.rank
        }}</span>
        <span class="min-w-0 flex-1 truncate"><bdi>{{ entry.name }}</bdi></span>
        <span v-if="!entry.hints && !entry.corrected" class="text-(--a)">
          <SparklesIcon class="size-4" aria-hidden="true" />
          <span class="sr-only">{{ t('win.flawless') }}</span>
        </span>
        <span v-if="entry.hints" class="flex items-center gap-1 text-sm text-muted">
          <LightBulbIcon class="size-3.5" aria-hidden="true" />
          <span aria-hidden="true">{{ entry.hints }}</span>
          <span class="sr-only">{{ t('play.hints', entry.hints) }}</span>
        </span>
        <span v-if="entry.corrected" class="text-muted">
          <PaintBrushIcon class="size-3.5" aria-hidden="true" />
          <span class="sr-only">{{ t('ink.corrected') }}</span>
        </span>
        <span class="w-14 shrink-0 text-right font-semibold">{{ formatTime(entry.ms) }}</span>
      </li>
    </ol>
    <p v-if="rows.length" class="mt-3 text-xs text-muted">{{ t('leaderboard.order') }}</p>

    <div v-else class="mt-2 grid gap-1.5" aria-hidden="true">
      <span v-for="i in 3" :key="i" class="h-7.5 animate-pulse rounded-lg bg-raised" />
    </div>
  </section>
</template>
