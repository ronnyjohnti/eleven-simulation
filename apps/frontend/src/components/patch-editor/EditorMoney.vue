<template>
  <label class="field">
    {{ label }}
    <MoneyInput
      v-model="amount"
      lazy
      :currency="currency"
      class="w-full min-w-0 px-2.5 py-2 text-[13px] text-on-surface bg-surface border border-outline-variant/40 rounded-[var(--radius-control)]"
    />
    <span v-if="hint" class="hint">{{ hint }}</span>
  </label>
</template>

<script setup lang="ts">
import type { CurrencyCode } from '@eleven/shared-types'
import MoneyInput from '@/components/app/MoneyInput.vue'

defineProps<{ label: string; currency: CurrencyCode; hint?: string | undefined }>()
/** In euros, as the game keeps it. */
const amount = defineModel<number>({ required: true })
</script>

<style scoped src="./editor-fields.css"></style>
