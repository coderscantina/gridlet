<script setup lang="ts">
import { useHead } from '@/core/head'
import { useSettings } from '@/core/settings'
import { watchEffect } from 'vue'
import { useI18n } from 'vue-i18n'
import AccountDialog from '@/components/AccountDialog.vue'
import { locales } from '@/i18n'

const settings = useSettings()
const { locale } = useI18n()

watchEffect(() => {
  const next = locales.find((l) => l === settings.value.locale) ?? 'en'
  locale.value = next
  document.documentElement.lang = next
})
useHead()
</script>

<template>
  <RouterView v-slot="{ Component, route }">
    <Transition
      mode="out-in"
      enter-from-class="opacity-0 translate-y-3"
      leave-to-class="opacity-0 -translate-y-2"
      enter-active-class="transition duration-300 ease-out"
      leave-active-class="transition duration-150 ease-in"
    >
      <component :is="Component" :key="route.fullPath" />
    </Transition>
  </RouterView>
  <AccountDialog />
</template>
