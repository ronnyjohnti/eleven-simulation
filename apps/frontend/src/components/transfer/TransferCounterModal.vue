<template>
  <div class="fixed inset-0 z-50 bg-surface-container-lowest/80 backdrop-blur-md flex items-center justify-center p-4" @click.self="emit('close')">
    <div class="bg-surface border border-outline-variant rounded-xl w-full max-w-md shadow-2xl flex flex-col overflow-hidden">
      <header class="bg-surface-container-low px-5 py-3 border-b border-outline-variant flex items-center justify-between">
        <h2 class="text-headline-sm font-bold text-on-surface">{{ t('transfers.counter') }}</h2>
        <button
          type="button"
          class="p-1 rounded text-outline hover:text-on-surface"
          :aria-label="t('common.close')"
          @click="emit('close')"
        >
          <span class="material-symbols-outlined text-[20px]">close</span>
        </button>
      </header>

      <form class="p-5 flex flex-col gap-4" @submit.prevent="handleSubmit">
        <div class="text-body-sm text-on-surface-variant">
          {{ t('transfers.counterModalPlayer') }}: <strong class="text-on-surface">{{ playerName }}</strong>
          <span class="block text-outline text-xs mt-0.5">
            {{ t('transfers.counterModalOriginalOffer', { value: formatCurrency(offer.fee) }) }}
          </span>
        </div>

        <div class="flex flex-col gap-1.5">
          <label class="text-label-xs font-label-xs uppercase text-outline">
            {{ t('transfers.counterModalNewAmount') }}
          </label>
          <div class="flex items-center gap-1.5">
            <span class="font-data-mono text-outline">R$</span>
            <input
              v-model.number="amount"
              type="number"
              min="0"
              step="50000"
              required
              class="w-full bg-surface-container border border-outline-variant rounded px-3 py-2 text-headline-sm font-data-mono font-bold text-secondary focus:border-primary focus:outline-none"
            />
          </div>
        </div>

        <div v-if="modalError" class="p-2.5 rounded bg-error-container/20 border border-error/40 text-error text-xs">
          {{ modalError }}
        </div>

        <div class="flex items-center justify-end gap-2 pt-2 border-t border-outline-variant/60">
          <button
            type="button"
            class="px-4 py-2 rounded bg-surface-container hover:bg-surface-container-high text-on-surface text-label-xs uppercase font-bold"
            @click="emit('close')"
          >
            {{ t('common.cancel') }}
          </button>
          <button
            type="submit"
            class="px-5 py-2 rounded bg-primary-container hover:bg-[#2EFA92] text-on-primary font-bold text-label-xs uppercase tracking-wider disabled:opacity-50"
            :disabled="actionBusy"
          >
            {{ t('transfers.counterModalSubmit') }}
          </button>
        </div>
      </form>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import type { TransferOffer } from '@eleven/shared-types'
import { formatCompactNumber } from '@/utils/formatters'

const props = defineProps<{
  offer: TransferOffer
  playerName: string
  actionBusy: boolean
  modalError?: string
}>()

const emit = defineEmits<{
  (e: 'close'): void
  (e: 'submit', counterAmount: number): void
}>()

const { t } = useI18n()
const amount = ref<number>(Math.round(props.offer.fee * 1.25))

function handleSubmit(): void {
  emit('submit', amount.value)
}

function formatCurrency(value: number): string {
  if (value >= 1_000_000) {
    return `R$ ${formatCompactNumber(value)}`
  }
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    maximumFractionDigits: 0,
  }).format(value)
}
</script>
