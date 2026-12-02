<script setup lang="ts">
import { browserSupportsWebAuthn, WebAuthnError } from '@simplewebauthn/browser'
import { useMutation } from '@tanstack/vue-query'
import { ArrowRightStartOnRectangleIcon, FingerPrintIcon, KeyIcon, TrashIcon } from '@heroicons/vue/20/solid'
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { api, ApiError } from '@/core/api'
import { cleanName, NAME_MAX, NAME_MIN } from '@/core/contract'
import { usePlayer } from '@/core/player'
import { queryClient, useFriends } from '@/core/queries'
import { useProgress } from '@/core/progress'

const { t } = useI18n()
const router = useRouter()
const account = usePlayer()
const { player, dialogOpen } = account

const supported = browserSupportsWebAuthn()
const name = ref('')
const confirmDelete = ref(false)
const notice = ref('')
const validName = computed(() => cleanName(name.value))

const { data: friends } = useFriends(useProgress().today)
const others = computed(() => friends.value?.filter((friend) => !friend.you) ?? [])
const unfriend = useMutation({
  mutationFn: (id: string) => account.asPlayer(() => api.removeFriend(id)),
  onSuccess: () => queryClient.invalidateQueries({ queryKey: ['friends'] }),
})

const actions = {
  join: () => account.join(validName.value!),
  login: account.login,
  rename: () => account.rename(validName.value!),
  addPasskey: account.addPasskey,
  logout: account.logout,
  remove: account.remove,
}
type Action = keyof typeof actions

function explain(error: unknown) {
  if (error instanceof ApiError) {
    if (error.status === 0) return t('account.error.offline')
    if (error.code === 'unknown-passkey') return t('account.error.unknownPasskey')
    if (error.status === 401) return t('account.error.signedOut')
  }
  if (error instanceof WebAuthnError && error.code === 'ERROR_AUTHENTICATOR_PREVIOUSLY_REGISTERED') return t('account.error.hasPasskey')
  if (error instanceof Error && ['NotAllowedError', 'AbortError'].includes(error.name)) return t('account.error.cancelled')
  return t('account.error.failed')
}

const { mutate, isPending, error, reset } = useMutation({
  mutationFn: (action: Action) => actions[action](),
  onMutate: () => (notice.value = ''),
  onSuccess(_, action) {
    void queryClient.invalidateQueries()
    if (action === 'rename') notice.value = t('account.renamed')
    else if (action === 'addPasskey') notice.value = t('account.passkeyAdded')
    else {
      dialogOpen.value = false
      const next = account.target.value
      if (next && player.value) void router.push(next)
    }
  },
})

watch(dialogOpen, (open) => {
  if (!open) return
  name.value = player.value?.name ?? ''
  confirmDelete.value = false
  notice.value = ''
  reset()
})
</script>

<template>
  <Dialog v-model:open="dialogOpen">
    <DialogContent style="--a: #5eead4; --b: #c084fc">
      <template v-if="!player">
        <DialogTitle>{{ t('account.joinTitle') }}</DialogTitle>
        <DialogDescription class="mt-1 text-[15px]">{{ t('account.joinLead') }}</DialogDescription>

        <form v-if="supported" class="mt-5" @submit.prevent="validName && mutate('join')">
          <label for="nickname" class="text-sm font-semibold">{{ t('account.nickname') }}</label>
          <input
            id="nickname"
            v-model="name"
            autocomplete="nickname"
            :maxlength="NAME_MAX"
            :placeholder="t('account.nicknameHint', { min: NAME_MIN, max: NAME_MAX })"
            class="mt-1.5 h-12 w-full rounded-xl bg-raised px-4 text-base ring-1 ring-line outline-none placeholder:text-fg/50 focus-visible:ring-fg/70"
          />
          <Button type="submit" variant="accent" size="lg" class="mt-3 w-full" :disabled="!validName || isPending">
            <FingerPrintIcon />
            {{ t('account.join') }}
          </Button>
          <div class="mt-5 flex items-center justify-between gap-3 border-t border-line pt-4">
            <p class="text-sm text-muted">{{ t('account.haveAccount') }}</p>
            <Button type="button" variant="secondary" size="sm" :disabled="isPending" @click="mutate('login')">{{
              t('account.login')
            }}</Button>
          </div>
        </form>
        <p v-else class="mt-5">{{ t('account.unsupported') }}</p>
      </template>

      <template v-else>
        <DialogTitle class="truncate pr-10"><bdi>{{ player.name }}</bdi></DialogTitle>
        <DialogDescription class="mt-1 text-[15px]">{{ t('account.lead') }}</DialogDescription>

        <form class="mt-5" @submit.prevent="validName && mutate('rename')">
          <label for="nickname" class="text-sm font-semibold">{{ t('account.nickname') }}</label>
          <div class="mt-1.5 flex gap-2">
            <input
              id="nickname"
              v-model="name"
              autocomplete="nickname"
              :maxlength="NAME_MAX"
              class="h-11 min-w-0 flex-1 rounded-xl bg-raised px-4 text-base ring-1 ring-line outline-none focus-visible:ring-fg/70"
            />
            <Button type="submit" :disabled="!validName || validName === player.name || isPending">{{ t('account.save') }}</Button>
          </div>
        </form>

        <section v-if="others.length" class="mt-5">
          <h3 class="text-sm font-semibold">{{ t('friends.title') }}</h3>
          <ul class="mt-1.5 max-h-44 overflow-y-auto rounded-xl ring-1 ring-line">
            <li v-for="friend in others" :key="friend.id" class="flex items-center gap-2 border-line py-1 pr-1 pl-4 not-first:border-t">
              <span class="min-w-0 flex-1 truncate"><bdi>{{ friend.name }}</bdi></span>
              <Button
                variant="ghost"
                size="sm"
                :disabled="unfriend.isPending.value"
                :aria-label="t('friends.removeName', { name: friend.name })"
                @click="unfriend.mutate(friend.id)"
              >
                {{ t('friends.remove') }}
              </Button>
            </li>
          </ul>
        </section>

        <div class="mt-5 grid gap-2">
          <Button class="justify-start" :disabled="isPending" @click="mutate('addPasskey')">
            <KeyIcon />
            {{ t('account.addPasskey') }}
          </Button>
          <Button class="justify-start" :disabled="isPending" @click="mutate('logout')">
            <ArrowRightStartOnRectangleIcon />
            {{ t('account.logout') }}
          </Button>
          <Button
            v-if="!confirmDelete"
            variant="ghost"
            class="justify-start text-danger hover:text-danger"
            :disabled="isPending"
            @click="confirmDelete = true"
          >
            <TrashIcon />
            {{ t('account.delete') }}
          </Button>
          <div v-else class="rounded-xl p-4 ring-1 ring-danger/50">
            <p class="text-sm">{{ t('account.deleteWarning') }}</p>
            <div class="mt-3 flex gap-2">
              <Button size="sm" :disabled="isPending" @click="confirmDelete = false">{{ t('account.keep') }}</Button>
              <Button variant="ghost" size="sm" class="text-danger hover:text-danger" :disabled="isPending" @click="mutate('remove')">
                {{ t('account.deleteConfirm') }}
              </Button>
            </div>
          </div>
        </div>
      </template>

      <p role="status" class="mt-4 text-sm empty:hidden" :class="error ? 'text-danger' : 'text-success'">
        {{ error ? explain(error) : notice }}
      </p>
      <p class="mt-4 text-xs leading-relaxed text-muted">{{ t('account.privacy') }}</p>
    </DialogContent>
  </Dialog>
</template>
