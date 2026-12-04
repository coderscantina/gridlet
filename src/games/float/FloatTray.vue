<script setup lang="ts">
import { PencilIcon } from '@heroicons/vue/20/solid'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import HapticSwitch from '@/components/HapticSwitch.vue'
import FloatBalloon from './FloatBalloon.vue'
import { digits, SIZE } from './rules'

/** A balloon per digit, which loses air with every one on the board, and the pencil for notes. */
const props = defineProps<{
  cells: readonly number[]
  /** The digit in the chosen cell. */
  current: number
  disabled: boolean
}>()
defineEmits<{ pick: [digit: number] }>()
const noting = defineModel<boolean>('noting', { required: true })
const { t } = useI18n()

const left = computed(() => digits.map((digit) => Math.max(0, SIZE - props.cells.filter((other) => other === digit).length)))
const slot =
  'relative h-14 rounded-xl ring-1 transition-[background-color,box-shadow,opacity] duration-200 touch-manipulation disabled:opacity-50'
</script>

<template>
  <div class="grid w-full grid-cols-7 gap-1 sm:gap-2">
    <button
      v-for="(digit, i) in digits"
      :key="digit"
      type="button"
      tabindex="-1"
      class="group/digit"
      :class="[slot, digit === current ? 'bg-raised ring-fg/70' : 'bg-surface ring-line']"
      :aria-label="String(digit)"
      :disabled="disabled"
      @mousedown.prevent
      @click="$emit('pick', digit)"
    >
      <svg viewBox="0 0 1 1" class="mx-auto h-full w-full overflow-visible" aria-hidden="true">
        <g transform="translate(.5 .5)">
          <g
            class="transition-[scale,opacity] duration-300 ease-[cubic-bezier(0.34,2.2,0.5,1)] group-active/digit:scale-x-115 group-active/digit:scale-y-80 group-active/digit:duration-75"
            :class="!left[i] && 'opacity-40'"
          >
            <FloatBalloon :digit="digit" :air="noting ? 0 : left[i]! / SIZE" />
          </g>
        </g>
      </svg>
      <HapticSwitch />
    </button>
    <button
      type="button"
      tabindex="-1"
      :class="[slot, noting ? 'bg-fg text-ink ring-fg' : 'bg-surface text-muted ring-line']"
      :aria-label="t('games.float.notes')"
      :aria-pressed="noting"
      :disabled="disabled"
      @mousedown.prevent
      @click="noting = !noting"
    >
      <PencilIcon
        class="mx-auto size-5 transition-[rotate] duration-300 ease-[cubic-bezier(0.34,2.2,0.5,1)]"
        :class="noting && '-rotate-12'"
      />
      <HapticSwitch />
    </button>
  </div>
</template>
