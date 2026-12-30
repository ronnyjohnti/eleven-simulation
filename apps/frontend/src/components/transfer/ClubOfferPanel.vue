<template>
  <form class="flex flex-col gap-4" @submit.prevent="send">
    <template v-if="type === 'permanent'">
      <p
        v-if="player.releaseClause"
        class="p-3 rounded-lg bg-primary/10 text-primary text-body-sm"
      >
        {{ t('transfers.negotiation.releaseClause', { value: money(player.releaseClause) }) }}
      </p>
      <FeePlanFields v-model:fee="fee" :plan="plan" :base-fee="player.value" :currency="currency">
        <template #forecast><ForecastBadge :forecast="feeForecast" /></template>
      </FeePlanFields>
      <TransferBudgetCheck :years="budgetYears" />
      <TransferClauseFields
        v-model:bonuses="bonuses"
        v-model:sell-on="sellOn"
        :currency="currency"
      />
    </template>
    <template v-else>
      <LoanTermsFields
        v-model="loanTerms"
        :player="player"
        :currency="currency"
        :current-date="currentDate"
        :extends-from="loanInProgress?.loanUntil"
      />
      <p><ForecastBadge :forecast="loanForecast" /></p>
      <TransferBudgetCheck v-if="loanBudgetYears.length > 0" :years="loanBudgetYears" />
    </template>

    <div class="flex flex-wrap items-center justify-end gap-3 pt-3 border-t border-outline-variant/60">
      <BaseButton variant="ghost" @click="$emit('close')">{{ t('common.cancel') }}</BaseButton>
      <BaseButton type="submit" :disabled="busy || !canSend">
        {{ t('transfers.sendOfferToClub') }}
        <span class="material-symbols-outlined text-[18px]">send</span>
      </BaseButton>
    </div>
  </form>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import type { Club, CurrencyCode, Player, TransferBonuses, TransferOffer } from '@eleven/shared-types'
import {
  createDefaultPaymentSchedule,
  evaluateLoanOffer,
  forecastFeeResponse,
  getOfferWorth,
  isBorrowed,
  obligationSchedule,
  type FeeForecast,
} from '@eleven/simulation-engine'
import BaseButton from '@/components/base/BaseButton.vue'
import { usePaymentPlan } from '@/composables/usePaymentPlan'
import { useTransferBudget } from '@/composables/useTransferBudget'
import { formatOriginalMoney } from '@/utils/money'
import { buildLoanDeal, type LoanTerms, type OfferTerms } from '@/utils/transferTerms'
import FeePlanFields from './FeePlanFields.vue'
import ForecastBadge from './ForecastBadge.vue'
import LoanTermsFields from './LoanTermsFields.vue'
import TransferBudgetCheck from './TransferBudgetCheck.vue'
import TransferClauseFields from './TransferClauseFields.vue'

/** What the manager offers to the club of a player, to buy or to borrow him. */
const props = defineProps<{
  type: 'permanent' | 'loan'
  player: Player
  seller: Club
  buyer: Club
  currency: CurrencyCode
  currentDate: string
  busy: boolean
}>()
const emit = defineEmits<{ close: []; submit: [terms: OfferTerms] }>()

const { t } = useI18n()
const money = (euros: number) => formatOriginalMoney(euros, props.currency)
const { checkSchedule } = useTransferBudget()

const fee = ref(Math.round(props.player.value || 1_000_000))
const plan = usePaymentPlan(fee, () => props.currentDate)
const bonuses = ref<TransferBonuses>({})
const sellOn = ref(0)
const budgetYears = computed(() =>
  checkSchedule(
    plan.rows.value.length > 0
      ? plan.toSchedule()
      : createDefaultPaymentSchedule(fee.value, props.currentDate),
  ),
)
const feeForecast = computed<FeeForecast>(() => {
  const terms = { fee: fee.value, bonuses: bonuses.value, sellOnClause: sellOn.value }
  const worth = getOfferWorth(terms, props.player, props.seller, props.buyer)
  return forecastFeeResponse(worth, props.player, props.seller)
})

/** The player is already here on loan: he may be bought, or stay for longer. */
const loanInProgress = computed(() =>
  isBorrowed(props.player) && props.player.clubId === props.buyer.id ? props.player.loan : undefined,
)
const loanTerms = ref<LoanTerms>({
  months: 12,
  salaryShare: (loanInProgress.value?.wageSharePercentage ?? 100) / 100,
  noEarlyReturn: false,
})
const loanDeal = computed(() =>
  buildLoanDeal(props.player, props.buyer.id, loanTerms.value, props.currentDate),
)
const loanForecast = computed<FeeForecast>(() => {
  const offer = { type: 'loan', fee: 0, loan: loanDeal.value } as TransferOffer
  const { decision } = evaluateLoanOffer(offer, props.player, props.seller)
  return decision === 'pending' ? 'countered' : decision
})
/** Only a purchase that is certain takes from the budget. */
const loanBudgetYears = computed(() =>
  loanTerms.value.purchase?.type === 'obligation'
    ? checkSchedule(obligationSchedule(loanTerms.value.purchase, loanDeal.value.endDate, 'loan'))
    : [],
)

const canSend = computed(() => {
  if (props.type === 'permanent') {
    return plan.isBalanced.value && budgetYears.value.every((item) => item.fits)
  }
  const { purchase } = loanTerms.value
  return (!purchase || purchase.fee > 0) && loanBudgetYears.value.every((item) => item.fits)
})

function send() {
  if (props.type === 'loan') {
    // The loan terms have no fee, only the share of the wages
    emit('submit', { type: 'loan', fee: 0, loan: loanTerms.value, schedule: [] })
    return
  }
  emit('submit', {
    type: 'permanent',
    fee: fee.value,
    schedule: plan.toSchedule(),
    bonuses: { ...bonuses.value },
    sellOnClause: sellOn.value,
  })
}
</script>
