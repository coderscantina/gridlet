<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { Button } from '@/components/ui/button'
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import type { Game } from '@/core/registry'
import GameArt from './GameArt.vue'

const props = defineProps<{ game: Game }>()
const open = defineModel<boolean>('open', { required: true })
const { t } = useI18n()
const rules = computed(() => [
  ...(['a', 'b', 'c'] as const).map((rule) => t(`games.${props.game.id}.rules.${rule}`)),
  ...('ink' in props.game ? [t('ink.rule')] : []),
])
</script>

<template>
  <Dialog v-model:open="open">
    <DialogContent :style="{ '--a': game.accent[0], '--b': game.accent[1] }">
      <div class="-mx-6 -mt-6 mb-5 grid place-items-center rounded-t-2xl bg-linear-to-br from-(--a)/25 via-(--b)/10 to-transparent py-6">
        <GameArt :game="game.id" class="w-24" />
      </div>
      <DialogTitle>{{ t(`games.${game.id}.name`) }}</DialogTitle>
      <DialogDescription class="mt-1 text-[15px]">{{ t(`games.${game.id}.tagline`) }}</DialogDescription>
      <ol class="mt-5 space-y-3">
        <li v-for="(rule, i) in rules" :key="i" class="flex gap-3 leading-relaxed">
          <span class="grid size-6 shrink-0 place-items-center rounded-lg bg-(--a)/15 font-display font-bold text-(--a) tabular-nums">{{
            i + 1
          }}</span>
          <span>{{ rule }}</span>
        </li>
      </ol>
      <DialogClose as-child>
        <Button variant="accent" size="lg" class="mt-6 w-full">{{ t('play.gotIt') }}</Button>
      </DialogClose>
    </DialogContent>
  </Dialog>
</template>
