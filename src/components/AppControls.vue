<script setup lang="ts">
import { LanguageIcon, MusicalNoteIcon, SignalIcon, SignalSlashIcon, SpeakerWaveIcon, SpeakerXMarkIcon } from '@heroicons/vue/24/outline'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { Button } from '@/components/ui/button'
import { feedback } from '@/core/feedback'
import { haptic, hapticsSupported } from '@/core/haptics'
import { useSettings } from '@/core/settings'
import { locales } from '@/i18n'
import HapticSwitch from './HapticSwitch.vue'

const settings = useSettings()
const { t } = useI18n()

const soundMode = computed(() => (!settings.value.sound ? 'off' : settings.value.music ? 'music' : 'sound'))
const soundIcons = { sound: SpeakerWaveIcon, music: MusicalNoteIcon, off: SpeakerXMarkIcon }

/** Sounds, sounds with music, silence. Whatever is turned on plays once, so the player hears what they chose. */
function cycleSound() {
  const { sound, music } = settings.value
  settings.value.sound = !sound || !music
  settings.value.music = sound && !music
  feedback.melody()
}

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
    <Button variant="ghost" size="icon" :aria-label="t(`common.soundMode.${soundMode}`)" @click="cycleSound">
      <component :is="soundIcons[soundMode]" />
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
