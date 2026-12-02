<script setup lang="ts">
import { useClipboard } from '@vueuse/core'
import { useMutation } from '@tanstack/vue-query'
import { CheckIcon, UserPlusIcon } from '@heroicons/vue/20/solid'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { Button } from '@/components/ui/button'
import { api } from '@/core/api'
import { usePlayer } from '@/core/player'
import { useFriends } from '@/core/queries'
import { games, type GameId } from '@/core/registry'
import { sharesNatively } from '@/core/share'
import CrownMark from './CrownMark.vue'

/** How the player's friends did on one day. The best in a game wears its crown. */
const props = defineProps<{ day: string }>()
const { t } = useI18n()
const { player } = usePlayer()
const { data, isError, refetch } = useFriends(() => props.day)
const alone = computed(() => data.value?.length === 1)

/** A crown needs someone to win against. */
const contested = (game: GameId) => data.value!.filter((friend) => friend.results[game]).length > 1

const { copy, copied } = useClipboard({ legacy: true, copiedDuring: 4000 })
const invite = useMutation({
  mutationFn: api.invite,
  async onSuccess({ from, token }) {
    const text = `${t('friends.inviteText')}\n${location.origin}/friend/${from}/${token}`
    if (sharesNatively) await navigator.share({ text }).catch(() => undefined)
    else await copy(text)
  },
})
</script>

<template>
  <section v-if="player" class="rounded-2xl bg-surface p-4 ring-1 ring-line sm:p-5" style="--a: #5eead4; --b: #c084fc">
    <div class="flex items-center justify-between gap-3">
      <h2 class="font-display text-xl font-bold tracking-tight">{{ t('friends.title') }}</h2>
      <Button size="sm" :disabled="invite.isPending.value" @click="invite.mutate()">
        <CheckIcon v-if="copied" />
        <UserPlusIcon v-else />
        {{ copied ? t('friends.copied') : t('friends.invite') }}
      </Button>
    </div>
    <p v-if="invite.isError.value" role="status" class="mt-2 text-sm text-danger">{{ t('friends.inviteFailed') }}</p>

    <p v-if="alone" class="mt-2 text-sm leading-relaxed text-muted">{{ t('friends.empty') }}</p>
    <div v-else-if="isError && !data" class="mt-2 flex items-center justify-between gap-3">
      <p class="text-sm text-muted">{{ t('friends.failed') }}</p>
      <Button variant="ghost" size="sm" @click="refetch()">{{ t('common.retry') }}</Button>
    </div>
    <template v-else-if="data">
      <ol class="mt-3 grid grid-cols-1 gap-1">
        <li
          v-for="friend in data"
          :key="friend.id"
          class="-mx-2 flex items-center gap-3 rounded-xl px-2 py-2"
          :class="friend.you && 'bg-raised/60'"
          :aria-current="friend.you || undefined"
        >
          <span class="min-w-0 flex-1 truncate font-semibold"><bdi>{{ friend.name }}</bdi></span>
          <ul class="flex gap-1">
            <li
              v-for="game in games"
              :key="game.id"
              class="relative grid size-6 place-items-center rounded-md sm:size-7"
              :class="friend.results[game.id] ? 'bg-linear-to-br from-(--a) to-(--b) text-ink' : 'bg-raised text-fg/25'"
              :style="{ '--a': game.accent[0], '--b': game.accent[1] }"
              :title="t(`games.${game.id}.name`)"
            >
              <component :is="game.icon" class="size-3.5 sm:size-4" aria-hidden="true" />
              <span class="sr-only">
                {{ t(`games.${game.id}.name`) }}:
                {{ friend.results[game.id] ? t('friends.rank', { rank: friend.results[game.id]!.rank }) : t('friends.open') }}
              </span>
              <CrownMark v-if="friend.results[game.id]?.rank === 1 && contested(game.id)" class="absolute -top-2 w-4 text-flame" />
            </li>
          </ul>
          <span class="flex w-8 items-center justify-end gap-1 font-display font-bold tabular-nums" :class="!friend.crowns && 'text-fg/35'">
            {{ friend.crowns }}<span class="sr-only">{{ t('friends.crowns') }}</span>
          </span>
        </li>
      </ol>
      <p class="mt-3 text-xs leading-relaxed text-muted">{{ t('friends.order') }}</p>
    </template>
    <div v-else class="mt-3 grid gap-1.5" aria-hidden="true">
      <span v-for="i in 2" :key="i" class="h-9 animate-pulse rounded-lg bg-raised" />
    </div>
  </section>
</template>
