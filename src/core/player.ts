import { startAuthentication, startRegistration } from '@simplewebauthn/browser'
import { createGlobalState, StorageSerializers, useStorage } from '@vueuse/core'
import { ref, shallowRef } from 'vue'
import type { RouteLocationRaw } from 'vue-router'
import { api, ApiError } from './api'
import type { Player } from './contract'

/**
 * The signed-in player. The session itself is a cookie scripts can't read. This copy of id and name
 * lets the app know who plays while offline.
 */
export const usePlayer = createGlobalState(() => {
  const player = useStorage<Player | null>('gridlet:player', null, localStorage, { serializer: StorageSerializers.object })
  /** Whose progress is on this device. Stays after signing out. */
  const owner = useStorage<string | null>('gridlet:owner', null, localStorage, { serializer: StorageSerializers.string })
  const dialogOpen = ref(false)
  /** The daily that asked for the sign-in, opened once it succeeds. */
  const target = shallowRef<RouteLocationRaw | null>(null)

  function openDialog(next: RouteLocationRaw | null = null) {
    target.value = next
    dialogOpen.value = true
  }

  /** Runs a call as the player. When the server no longer knows the session, the app signs out too. */
  async function asPlayer<T>(call: () => Promise<T>): Promise<T> {
    try {
      return await call()
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) player.value = null
      throw error
    }
  }

  return {
    player,
    owner,
    dialogOpen,
    target,
    openDialog,
    asPlayer,
    async join(name: string) {
      player.value = await api.join(await startRegistration({ optionsJSON: await api.joinOptions(name) }))
    },
    async login() {
      player.value = await api.login(await startAuthentication({ optionsJSON: await api.loginOptions() }))
    },
    async logout() {
      await api.logout()
      player.value = null
    },
    async rename(name: string) {
      player.value = await asPlayer(() => api.rename(name))
    },
    async remove() {
      await asPlayer(api.deleteMe)
      owner.value = null
      player.value = null
    },
    addPasskey: () => asPlayer(async () => api.addPasskey(await startRegistration({ optionsJSON: await api.passkeyOptions() }))),
    /** Checks the session and renews it. Offline, the player stays signed in. */
    async refresh() {
      if (!player.value) return
      const current = await asPlayer(api.me).catch(() => null)
      if (current) player.value = current
    },
  }
})
