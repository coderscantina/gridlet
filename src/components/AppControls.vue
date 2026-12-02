<script setup lang="ts">
import { Languages, Volume2, VolumeX } from 'lucide-vue-next'
import { useI18n } from 'vue-i18n'
import { Button } from '@/components/ui/button'
import { useSettings } from '@/core/settings'
import { locales } from '@/i18n'

const settings = useSettings()
const { t } = useI18n()

function cycleLocale() {
  const i = locales.indexOf(settings.value.locale as (typeof locales)[number])
  settings.value.locale = locales[(i + 1) % locales.length]!
}
</script>

<template>
  <div class="flex items-center gap-1">
    <Button
      variant="ghost"
      size="icon"
      :aria-label="t('common.sound')"
      :aria-pressed="settings.sound"
      @click="settings.sound = !settings.sound"
    >
      <Volume2 v-if="settings.sound" />
      <VolumeX v-else />
    </Button>
    <Button variant="ghost" size="sm" :aria-label="t('common.language')" @click="cycleLocale">
      <Languages />
      <span class="uppercase">{{ settings.locale }}</span>
    </Button>
  </div>
</template>
