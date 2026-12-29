<template>
  <div
    role="group"
    :aria-label="label"
    class="flex items-center gap-1 bg-surface-container px-2 py-1 rounded-lg border border-outline-variant"
  >
    <span class="text-label-xs text-outline whitespace-nowrap">{{ label }}:</span>
    <template v-for="(bound, index) in BOUNDS" :key="bound">
      <span v-if="index > 0" class="text-outline text-xs">-</span>
      <input
        :value="shown(index === 0 ? min : max)"
        type="number"
        min="0"
        step="any"
        :placeholder="t(`transfers.${bound}`)"
        :aria-label="`${label}: ${t(`transfers.${bound}`)}`"
        class="w-16 bg-transparent text-body-sm text-on-surface text-center focus:outline-none"
        @change="onTyped(index, $event)"
      />
    </template>
  </div>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { displayCurrency, fromEuros, toEuros } from '@/utils/money'

const BOUNDS = ['minimum', 'maximum'] as const

/** Limits in euros, typed in the currency of the manager and in units of `unit`. */
const props = defineProps<{
  label: string
  min: number | null
  max: number | null
  unit: number
}>()
const emit = defineEmits<{ 'update:min': [value: number | null]; 'update:max': [value: number | null] }>()

const { t } = useI18n()

const shown = (euros: number | null) =>
  euros === null
    ? ''
    : Math.round((fromEuros(euros, displayCurrency.value) / props.unit) * 100) / 100

function onTyped(index: number, event: Event) {
  const text = (event.target as HTMLInputElement).value.trim()
  const value = text === '' ? null : toEuros(Number(text) * props.unit, displayCurrency.value)
  if (index === 0) emit('update:min', value)
  else emit('update:max', value)
}
</script>
