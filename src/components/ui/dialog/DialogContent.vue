<script setup lang="ts">
import { XMarkIcon } from '@heroicons/vue/24/outline'
import { DialogClose, DialogContent, DialogOverlay, DialogPortal } from 'reka-ui'
import type { HTMLAttributes, StyleValue } from 'vue'
import { useI18n } from 'vue-i18n'
import { cn } from '@/lib/utils'

const props = defineProps<{ class?: HTMLAttributes['class']; style?: StyleValue }>()
const { t } = useI18n()
</script>

<template>
  <DialogPortal>
    <DialogOverlay class="fixed inset-0 z-40 bg-ink/75 data-[state=open]:animate-[rise_200ms_ease_both]" />
    <DialogContent
      :style="props.style"
      :class="
        cn(
          'fixed top-1/2 left-1/2 z-50 max-h-[92dvh] w-[calc(100vw-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-2xl bg-surface p-6 shadow-2xl ring-1 ring-line outline-none data-[state=open]:animate-[pop_320ms_cubic-bezier(0.34,1.56,0.64,1)_both]',
          props.class,
        )
      "
    >
      <slot />
      <DialogClose
        class="absolute top-4 right-4 grid size-9 cursor-pointer place-items-center rounded-xl text-muted transition hover:bg-raised hover:text-fg focus-visible:ring-2 focus-visible:ring-fg/60 focus-visible:outline-none"
      >
        <XMarkIcon class="size-5" />
        <span class="sr-only">{{ t('common.close') }}</span>
      </DialogClose>
    </DialogContent>
  </DialogPortal>
</template>
