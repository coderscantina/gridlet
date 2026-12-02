<script setup lang="ts">
import { ArrowDownTrayIcon, CheckIcon, ShareIcon } from '@heroicons/vue/20/solid'
import { useI18n } from 'vue-i18n'
import { Button } from '@/components/ui/button'
import { sharesNatively, useShare, type Share } from '@/core/share'

defineProps<{ result: Share }>()
const { t } = useI18n()
const { share, savePicture, copied } = useShare()
</script>

<template>
  <div class="flex gap-2">
    <Button class="flex-1" @click="share(result)">
      <CheckIcon v-if="copied" />
      <ShareIcon v-else />
      {{ copied ? t('win.copied') : t('win.share') }}
    </Button>
    <Button
      v-if="!sharesNatively"
      size="icon"
      class="size-11"
      :aria-label="t('win.picture')"
      :title="t('win.picture')"
      @click="savePicture(result)"
    >
      <ArrowDownTrayIcon />
    </Button>
  </div>
</template>
