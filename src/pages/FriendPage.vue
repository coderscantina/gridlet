<script setup lang="ts">
import { useMutation, useQuery } from '@tanstack/vue-query'
import { UserPlusIcon } from '@heroicons/vue/20/solid'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import GridletMark from '@/components/GridletMark.vue'
import { Button } from '@/components/ui/button'
import { api, ApiError } from '@/core/api'
import { usePlayer } from '@/core/player'
import { queryClient } from '@/core/queries'

/** Where an invite link leads. */
const props = defineProps<{ from: string; token: string }>()
const { t } = useI18n()
const route = useRoute()
const router = useRouter()
const { player, openDialog, asPlayer } = usePlayer()

const own = computed(() => player.value?.id === props.from)
const { data: name, error } = useQuery({
  queryKey: ['invite', props.from, props.token],
  queryFn: () => api.invitedBy(props),
  retry: (count, failure) => count < 1 && !(failure instanceof ApiError && failure.status === 404),
})
const accept = useMutation({
  mutationFn: () => asPlayer(() => api.acceptInvite(props)),
  onSuccess() {
    void queryClient.invalidateQueries({ queryKey: ['friends'] })
    void router.replace({ name: 'day' })
  },
})

const explain = (failure: unknown) => {
  if (failure instanceof ApiError && failure.status === 404) return t('friends.expired')
  if (failure instanceof ApiError && failure.status === 409) return t('friends.full')
  return t('account.error.offline')
}
const problem = computed(() =>
  accept.error.value ? explain(accept.error.value) : error.value ? explain(error.value) : own.value ? t('friends.own') : '',
)
</script>

<template>
  <main class="grid min-h-dvh place-items-center px-4 py-10 text-center" style="--a: #5eead4; --b: #c084fc">
    <div class="w-full max-w-sm animate-rise">
      <GridletMark class="mx-auto size-16" />
      <h1 class="mt-6 font-display text-3xl leading-tight font-bold tracking-tight text-balance">
        {{ name ? t('friends.invitedBy', { name }) : t('friends.invited') }}
      </h1>
      <p class="mt-3 leading-relaxed text-pretty text-muted">{{ t('friends.lead') }}</p>
      <p v-if="problem" role="status" class="mt-6 font-semibold">{{ problem }}</p>
      <Button
        v-if="name && !own"
        variant="accent"
        size="lg"
        class="mt-6 w-full"
        :disabled="accept.isPending.value"
        @click="player ? accept.mutate() : openDialog(route.fullPath)"
      >
        <UserPlusIcon />
        {{ player ? t('friends.accept') : t('home.joinToPlay') }}
      </Button>
      <Button as-child variant="ghost" class="mt-2 w-full">
        <RouterLink to="/">{{ t('friends.later') }}</RouterLink>
      </Button>
    </div>
  </main>
</template>
