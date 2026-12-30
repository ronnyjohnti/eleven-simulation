<template>
  <div class="p-4 rounded-lg bg-surface-container border border-outline-variant flex flex-col gap-3">
    <div class="flex items-end justify-between flex-wrap gap-2">
      <div>
        <span class="text-label-xs uppercase tracking-wider text-outline">
          {{ t(receiving ? 'transfers.counterFeeLabel' : 'transfers.offerAmount') }}
        </span>
        <div
          class="text-display-md font-data-mono font-bold tracking-tight"
          :class="receiving ? 'text-secondary' : 'text-primary'"
        >
          {{ money(fee) }}
        </div>
      </div>
      <div class="flex items-center gap-2"><slot name="forecast" /></div>
    </div>
    <input
      v-model.number="fee"
      type="range"
      :aria-label="t(receiving ? 'transfers.counterFeeLabel' : 'transfers.offerAmount')"
      :min="range.min"
      :max="range.max"
      :step="range.step"
      class="w-full cursor-pointer"
      :class="receiving ? 'accent-secondary' : 'accent-primary'"
    />
    <div class="flex justify-between gap-2 text-[11px] font-data-mono text-outline">
      <span>{{ formatMoney(range.min, currency) }}</span>
      <span class="text-on-surface font-semibold">
        {{
          t(receiving ? 'transfers.negotiation.original' : 'transfers.negotiation.base', {
            value: money(baseFee),
          })
        }}
      </span>
      <span>{{ formatMoney(range.max, currency) }}</span>
    </div>
  </div>

  <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
    <div :class="BOX">
      <span class="text-label-xs uppercase text-outline">{{ downpaymentLabel }}</span>
      <MoneyInput
        :model-value="plan.downpayment.value"
        lazy
        :aria-label="downpaymentLabel"
        :currency="currency"
        :class="[FIELD, 'w-full text-body-md']"
        @update:model-value="plan.setDownpayment"
      />
      <span class="text-[11px] text-outline">
        {{
          t(
            receiving
              ? 'transfers.negotiation.immediateReceipt'
              : 'transfers.negotiation.budgetImpact',
          )
        }}
      </span>
    </div>
    <div :class="BOX">
      <span class="text-label-xs uppercase text-outline">
        {{ t(receiving ? 'transfers.counterInstallments' : 'transfers.installments') }}
      </span>
      <div class="flex items-center justify-between text-body-md font-data-mono">
        <strong :class="receiving ? 'text-primary' : 'text-secondary'">
          {{ money(plan.remainder.value) }}
        </strong>
        <button
          type="button"
          class="px-2 py-1 rounded bg-surface-container-high hover:bg-surface-container border border-outline-variant text-[11px] text-on-surface cursor-pointer"
          @click="plan.addRow"
        >
          + {{ t('transfers.schedule.addInstallment') }}
        </button>
      </div>
      <span class="text-[11px] text-outline">
        {{
          t(
            receiving
              ? 'transfers.negotiation.receivableCount'
              : 'transfers.negotiation.scheduledCount',
            { count: rows.length },
            rows.length,
          )
        }}
      </span>
    </div>
  </div>

  <div v-if="rows.length > 0" :class="BOX">
    <span class="text-label-xs uppercase text-outline">{{ t('transfers.schedule.title') }}</span>
    <p v-if="!plan.isBalanced.value" class="text-error text-body-sm" role="alert">
      {{ t('transfers.schedule.mismatch', { value: money(plan.remainder.value) }) }}
    </p>
    <div v-for="(row, index) in rows" :key="row.id" class="flex items-center gap-2">
      <MoneyInput
        v-model="row.amount"
        :currency="currency"
        :class="[FIELD, 'flex-1 min-w-0 text-body-sm']"
        :placeholder="t('transfers.schedule.amount')"
      />
      <input
        v-model="row.dueDate"
        type="date"
        :aria-label="t('transfers.schedule.dueDate')"
        :class="[FIELD, 'w-36 text-body-sm']"
      />
      <button
        type="button"
        class="p-1 rounded text-outline hover:text-error cursor-pointer"
        :aria-label="t('transfers.schedule.removeInstallment')"
        @click="plan.removeRow(index)"
      >
        <span class="material-symbols-outlined text-[18px]">delete</span>
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import type { CurrencyCode } from '@eleven/shared-types'
import MoneyInput from '@/components/app/MoneyInput.vue'
import type { usePaymentPlan } from '@/composables/usePaymentPlan'
import { formatMoney, formatOriginalMoney } from '@/utils/money'

const BOX = 'p-3 rounded-lg bg-surface-container border border-outline-variant flex flex-col gap-2'
const FIELD =
  'bg-surface-container-highest border border-outline-variant rounded px-2.5 py-1.5 font-data-mono text-on-surface focus:border-primary focus:outline-none'

/** The price of a transfer and when it is paid, for who pays or for who receives. */
const props = defineProps<{
  plan: ReturnType<typeof usePaymentPlan>
  /** The value of the player or, in a counter-offer, the fee that was offered. */
  baseFee: number
  currency: CurrencyCode
  receiving?: boolean
}>()
const fee = defineModel<number>('fee', { required: true })

const { t } = useI18n()
const money = (euros: number) => formatOriginalMoney(euros, props.currency)

const rows = computed(() => props.plan.rows.value)
const downpaymentLabel = computed(() =>
  t(props.receiving ? 'transfers.counterDownpayment' : 'transfers.downpayment'),
)
/** Slider limits in round steps that fit both a reserve and a star. */
const range = computed(() => {
  const step = Math.max(1, 10 ** (Math.floor(Math.log10(Math.max(1, props.baseFee))) - 2))
  const round = (amount: number) => Math.round(amount / step) * step
  const [from, to] = props.receiving ? [0.8, 2.2] : [0.4, 1.8]
  return { min: round(props.baseFee * from), max: round(props.baseFee * to), step }
})
</script>
