<template>
  <div
    class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
    @click.self="$emit('close')"
  >
    <div
      role="dialog"
      aria-modal="true"
      :aria-label="t('transfers.obligations.renegotiate')"
      class="w-full max-w-lg max-h-full overflow-y-auto bg-surface-container-low rounded-xl border border-outline-variant/20 shadow-2xl p-5 flex flex-col gap-4"
    >
      <header>
        <h2 class="font-headline-sm text-lg text-on-surface">
          {{ t('transfers.obligations.renegotiate') }}
        </h2>
        <p class="text-xs text-on-surface-variant">
          {{ playerName }} • {{ t('transfers.obligations.remaining') }}:
          <strong>{{ exactTotal }}</strong>
        </p>
      </header>

      <div v-for="(item, index) in schedule" :key="item.id" class="flex flex-wrap gap-2">
        <MoneyInput
          v-model="item.amount"
          :aria-label="t('transfers.schedule.amount')"
          :class="INPUT"
        />
        <input v-model="item.dueDate" type="date" :aria-label="t('transfers.schedule.dueDate')" :class="INPUT" />
        <BaseButton v-if="schedule.length > 1" variant="ghost" @click="schedule.splice(index, 1)">
          {{ t('transfers.schedule.removeInstallment') }}
        </BaseButton>
      </div>
      <BaseButton variant="ghost" class="self-start" @click="addInstallment">
        {{ t('transfers.schedule.addInstallment') }}
      </BaseButton>
      <p v-if="error" class="text-sm text-error" role="alert">{{ error }}</p>

      <footer class="flex justify-end gap-2">
        <BaseButton variant="ghost" @click="$emit('close')">{{ t('common.cancel') }}</BaseButton>
        <BaseButton @click="confirm">{{ t('common.confirm') }}</BaseButton>
      </footer>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import type { TransferInstallment } from '@eleven/shared-types'
import { addCareerDays } from '@eleven/simulation-engine'
import MoneyInput from '@/components/app/MoneyInput.vue'
import BaseButton from '@/components/base/BaseButton.vue'
import { currencySymbol, displayCurrency, fromEuros } from '@/utils/money'
import { settleRounding } from '@/utils/paymentRounding'
import { generateUuid } from '@/utils/uuid'

const DAYS_BETWEEN = 30
const INPUT =
  'flex-1 min-w-32 px-3 py-2 rounded-lg bg-surface-container-high border border-outline-variant/30 text-on-surface text-sm'

const props = defineProps<{
  playerName: string
  total: number
  currentDate: string
  error: string
}>()

const emit = defineEmits<{ close: []; confirm: [schedule: TransferInstallment[]] }>()

const { t, locale } = useI18n()

/** The new schedule has to add up to this amount, so it is shown in full. */
const exactTotal = computed(() => {
  const amount = Math.round(fromEuros(props.total, displayCurrency.value))
  return `${currencySymbol(displayCurrency.value)} ${amount.toLocaleString(locale.value)}`
})

const installment = (amount: number, after: string): TransferInstallment => ({
  id: `reneg_${generateUuid()}`,
  amount,
  dueDate: addCareerDays(after, DAYS_BETWEEN),
})
const schedule = ref([installment(props.total, props.currentDate)])

function addInstallment() {
  schedule.value.push(installment(0, schedule.value.at(-1)?.dueDate ?? props.currentDate))
}

/** Amounts typed in another currency may miss the total by a few euros, which go to the last one. */
function confirm() {
  emit('confirm', settleRounding(schedule.value, props.total))
}
</script>
