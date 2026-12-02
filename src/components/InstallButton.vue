<script setup lang="ts">
import { ArrowDownTrayIcon } from '@heroicons/vue/20/solid'
import { ArrowUpOnSquareIcon, DevicePhoneMobileIcon, PlusCircleIcon } from '@heroicons/vue/24/outline'
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { Button } from '@/components/ui/button'
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { useInstall } from '@/core/install'

const { t } = useI18n()
const { mode, prompt } = useInstall()
const showSteps = ref(false)
const steps = [
  { icon: ArrowUpOnSquareIcon, key: 'a' },
  { icon: PlusCircleIcon, key: 'b' },
  { icon: DevicePhoneMobileIcon, key: 'c' },
] as const

function install() {
  if (mode.value === 'prompt') void prompt()
  else showSteps.value = true
}
</script>

<template>
  <Button v-if="mode" variant="ghost" size="sm" @click="install">
    <ArrowDownTrayIcon />
    <span class="max-sm:sr-only">{{ t('install.button') }}</span>
  </Button>
  <Dialog v-model:open="showSteps">
    <DialogContent>
      <DialogTitle>{{ t('install.title') }}</DialogTitle>
      <DialogDescription class="mt-1 text-[15px]">{{ t('install.lead') }}</DialogDescription>
      <ol class="mt-5 space-y-3">
        <li v-for="step in steps" :key="step.key" class="flex items-center gap-3 leading-relaxed">
          <span class="grid size-8 shrink-0 place-items-center rounded-lg bg-raised text-fg">
            <component :is="step.icon" class="size-4.5" />
          </span>
          <span>{{ t(`install.ios.${step.key}`) }}</span>
        </li>
      </ol>
      <DialogClose as-child>
        <Button variant="secondary" size="lg" class="mt-6 w-full">{{ t('common.close') }}</Button>
      </DialogClose>
    </DialogContent>
  </Dialog>
</template>
