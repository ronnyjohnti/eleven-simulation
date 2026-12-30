<template>
  <form class="flex flex-col gap-5" @submit.prevent="send">
    <LoanTermsFields
      v-if="isLoan"
      v-model="loanTerms"
      counter
      :player="player"
      :currency="currency"
      :current-date="currentDate"
    />
    <template v-else>
      <FeePlanFields
        v-model:fee="fee"
        receiving
        :plan="plan"
        :base-fee="offer.fee"
        :currency="currency"
      >
        <template #forecast>
          <span
            class="px-2 py-0.5 rounded text-label-xs font-bold bg-surface-container-high border border-outline-variant text-on-surface"
          >
            {{ t('transfers.counterDifference', { diff: difference }) }}
          </span>
          <ForecastBadge :forecast="forecast" />
        </template>
      </FeePlanFields>
      <TransferClauseFields
        v-model:bonuses="bonuses"
        v-model:sell-on="sellOn"
        :currency="currency"
      />
    </template>

    <div class="flex flex-wrap items-center gap-3 pt-3 border-t border-outline-variant/60">
      <ForecastBadge v-if="isLoan" :forecast="forecast" />
      <BaseButton variant="ghost" class="ml-auto" @click="$emit('close')">
        {{ t('common.cancel') }}
      </BaseButton>
      <BaseButton
        type="submit"
        variant="accent"
        :disabled="busy || (!isLoan && !plan.isBalanced.value)"
      >
        <span class="material-symbols-outlined text-[18px]">swap_horiz</span>
        {{ t('transfers.counterModalSubmit') }}
      </BaseButton>
    </div>
  </form>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import type { Club, CurrencyCode, Player, TransferBonuses, TransferOffer } from '@eleven/shared-types'
import { buyerAcceptsCounter, type FeeForecast } from '@eleven/simulation-engine'
import BaseButton from '@/components/base/BaseButton.vue'
import { usePaymentPlan } from '@/composables/usePaymentPlan'
import { useTransferStore } from '@/stores/useTransferStore'
import type { CounterTerms, LoanTerms } from '@/utils/transferTerms'
import FeePlanFields from './FeePlanFields.vue'
import ForecastBadge from './ForecastBadge.vue'
import LoanTermsFields from './LoanTermsFields.vue'
import TransferClauseFields from './TransferClauseFields.vue'

/** The first counter-offer asks for this much more than what was offered. */
const FIRST_RAISE = 1.25
/** The other club answers in one hour to three days. */
const MAX_DELAY_HOURS = 72

/** What the manager asks from who wants one of his players. */
const props = defineProps<{
  offer: TransferOffer
  player: Player
  buyer: Club
  currency: CurrencyCode
  currentDate: string
  busy: boolean
}>()
const emit = defineEmits<{ close: []; submit: [terms: CounterTerms] }>()

const { t } = useI18n()
const transferStore = useTransferStore()

const isLoan = computed(() => props.offer.type === 'loan')
const fee = ref(Math.round(props.offer.fee * FIRST_RAISE))
const plan = usePaymentPlan(fee, () => props.currentDate)
const bonuses = ref<TransferBonuses>({ ...props.offer.bonuses })
const sellOn = ref(props.offer.sellOnClause ?? 0)
const clauses = computed(() => ({ bonuses: { ...bonuses.value }, sellOnClause: sellOn.value }))

const loanTerms = ref<LoanTerms>({
  months: 12,
  salaryShare: props.offer.loan?.salaryShare ?? 1,
  ...(props.offer.loan?.purchase ? { purchase: { ...props.offer.loan.purchase } } : {}),
  noEarlyReturn: false,
})
const askedLoan = computed(() => ({
  salaryShare: loanTerms.value.salaryShare,
  ...(loanTerms.value.purchase ? { purchase: { ...loanTerms.value.purchase } } : {}),
}))

const difference = computed(() => {
  const base = props.offer.fee
  const percent = base ? Math.round(((fee.value - base) / base) * 100) : 0
  return percent >= 0 ? `+${percent}` : `${percent}`
})

const asked = computed<TransferOffer>(() => {
  const { loan } = props.offer
  if (loan) {
    const agreed = { ...loan }
    delete agreed.purchase
    return {
      ...props.offer,
      originalTerms: { fee: 0, loan },
      loan: { ...agreed, ...askedLoan.value },
    }
  }
  const terms: TransferOffer = { ...props.offer, ...clauses.value, fee: fee.value }
  delete terms.paymentSchedule
  const paymentSchedule = plan.toSchedule()
  return paymentSchedule.length > 0 ? { ...terms, paymentSchedule } : terms
})
const forecast = computed<FeeForecast>(() =>
  buyerAcceptsCounter(props.buyer, transferStore.obligations, asked.value, props.player)
    ? 'accepted'
    : 'rejected',
)

function send() {
  const delayHours = Math.ceil(Math.random() * MAX_DELAY_HOURS)
  const answer = {
    offerId: props.offer.id,
    delayHours,
    responseScheduledDate: new Date(
      Date.parse(props.currentDate) + delayHours * 3_600_000,
    ).toISOString(),
  }
  emit(
    'submit',
    isLoan.value
      ? { ...answer, fee: props.offer.fee, loan: askedLoan.value }
      : {
          ...answer,
          fee: fee.value,
          downpayment: plan.downpayment.value,
          schedule: plan.toSchedule(),
          ...clauses.value,
        },
  )
}
</script>
