<template>
  <div class="flex items-center gap-1.5 min-w-0">
    <span class="font-data-mono text-outline">{{ currencySymbol(currency) }}</span>
    <input
      v-bind="$attrs"
      :value="shown"
      type="number"
      min="0"
      step="any"
      @input="lazy || onTyped($event)"
      @change="onTyped"
    />
  </div>
</template>

<script setup lang="ts">
import { computed, shallowRef } from 'vue'
import type { CurrencyCode } from '@eleven/shared-types'
import { currencySymbol, displayCurrency, fromEuros, toEuros } from '@/utils/money'

defineOptions({ inheritAttrs: false })
const props = defineProps<{
  currency?: CurrencyCode | undefined
  /** Waits for the end of the typing, for amounts that change others. */
  lazy?: boolean
}>()
/** In euros, as the game keeps it, though typed in the currency. */
const model = defineModel<number>({ required: true })

const currency = computed(() => props.currency ?? displayCurrency.value)
const typed = shallowRef<{ text: string; euros: number; currency: CurrencyCode }>()

// What was typed stays as it is, without the cents that the conversion there and back would add
const shown = computed(() =>
  typed.value?.euros === model.value && typed.value.currency === currency.value
    ? typed.value.text
    : Math.round(fromEuros(model.value, currency.value)),
)

function onTyped(event: Event) {
  const { value: text } = event.target as HTMLInputElement
  const amount = Math.max(0, Number(text) || 0)
  const euros = Math.round(toEuros(amount, currency.value))
  typed.value = { text, euros, currency: currency.value }
  model.value = euros
}
</script>
