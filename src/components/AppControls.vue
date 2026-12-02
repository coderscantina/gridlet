<script setup lang="ts">
import { LanguageIcon, SignalIcon, SignalSlashIcon, SpeakerWaveIcon, SpeakerXMarkIcon } from '@heroicons/vue/24/outline'
import { useI18n } from 'vue-i18n'
import { Button } from '@/components/ui/button'
import { haptic, hapticsSupported } from '@/core/haptics'
import { useSettings } from '@/core/settings'
import { locales } from '@/i18n'
import HapticSwitch from './HapticSwitch.vue'

const settings = useSettings()
const { t } = useI18n()

/** Turning vibration on buzzes once, so the switch proves itself. */
function toggleHaptics() {
  settings.value.haptics = !settings.value.haptics
  haptic([30])
}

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
      <SpeakerWaveIcon v-if="settings.sound" />
      <SpeakerXMarkIcon v-else />
    </Button>
    <Button
      v-if="hapticsSupported"
      variant="ghost"
      size="icon"
      class="relative"
      :aria-label="t('common.vibration')"
      :aria-pressed="settings.haptics"
      @click="toggleHaptics"
    >
      <SignalIcon v-if="settings.haptics" />
      <SignalSlashIcon v-else />
      <HapticSwitch v-if="!settings.haptics" force />
    </Button>
    <Button variant="ghost" size="sm" :aria-label="t('common.language')" @click="cycleLocale">
      <LanguageIcon />
      <span class="uppercase">{{ settings.locale }}</span>
    </Button>
  </div>
</template>
