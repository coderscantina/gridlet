<script setup lang="ts">
import { CheckIcon } from '@heroicons/vue/20/solid'
import { CheckboxRoot } from 'reka-ui'
import { useI18n } from 'vue-i18n'
import { Button } from '@/components/ui/button'
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { games } from '@/core/registry'
import { useRotation } from '@/core/rotation'
import GameArt from './GameArt.vue'

const open = defineModel<boolean>('open', { required: true })
const { t } = useI18n()
const { picks, isPicked, toggle } = useRotation()
</script>

<template>
  <Dialog v-model:open="open">
    <DialogContent style="--a: #5eead4; --b: #c084fc">
      <DialogTitle class="pr-10">{{ t('rotation.title') }}</DialogTitle>
      <DialogDescription class="mt-1 text-[15px]">{{ t('rotation.lead') }}</DialogDescription>
      <div class="mt-5 grid grid-cols-1 gap-2">
        <CheckboxRoot
          v-for="game in games"
          :key="game.id"
          :model-value="isPicked(game.id)"
          :disabled="picks.length === 1 && isPicked(game.id)"
          :aria-label="t(`games.${game.id}.name`)"
          class="group flex cursor-pointer items-center gap-3 rounded-xl bg-raised/40 p-2 pr-3 text-left ring-1 ring-line transition outline-none hover:bg-raised focus-visible:ring-fg/70 disabled:cursor-default data-[state=checked]:bg-raised data-[state=checked]:ring-(--a)/50"
          :style="{ '--a': game.accent[0], '--b': game.accent[1] }"
          @update:model-value="toggle(game.id)"
        >
          <GameArt
            :game="game.id"
            class="size-11 shrink-0 transition group-data-[state=unchecked]:opacity-40 group-data-[state=unchecked]:grayscale"
          />
          <span class="min-w-0 flex-1 transition group-data-[state=unchecked]:text-muted">
            <span class="block font-display text-lg leading-tight font-bold">{{ t(`games.${game.id}.name`) }}</span>
            <span class="block truncate text-sm text-muted">{{ t(`games.${game.id}.tagline`) }}</span>
          </span>
          <span
            class="grid size-6 shrink-0 place-items-center rounded-lg text-transparent ring-1 ring-line transition group-data-[state=checked]:bg-linear-to-br group-data-[state=checked]:from-(--a) group-data-[state=checked]:to-(--b) group-data-[state=checked]:text-ink group-data-[state=checked]:ring-0"
          >
            <CheckIcon class="size-4" />
          </span>
        </CheckboxRoot>
      </div>
      <p class="mt-4 text-sm leading-relaxed text-muted">{{ t('rotation.streak') }}</p>
      <DialogClose as-child>
        <Button variant="accent" size="lg" class="mt-5 w-full">{{ t('rotation.done', picks.length) }}</Button>
      </DialogClose>
    </DialogContent>
  </Dialog>
</template>
