<template>
  <article
    class="bg-surface-container-low rounded-xl border shadow-sm p-4 flex flex-col gap-3 min-w-0"
    :class="obligation.status === 'overdue' ? 'border-error/50' : 'border-outline-variant/15'"
  >
    <header class="flex items-start justify-between gap-3">
      <div class="flex flex-col min-w-0">
        <strong class="text-on-surface">{{ playerName }}</strong>
        <span class="text-xs text-on-surface-variant">{{ debtorName }} → {{ creditorName }}</span>
        <span v-if="obligation.origin" class="text-xs text-secondary">
          {{ t(`transfers.clauses.types.${obligation.origin}`) }}
        </span>
      </div>
      <BasePill class="shrink-0 whitespace-nowrap">
        {{ t(`transfers.obligations.status.${obligation.status}`) }}
      </BasePill>
    </header>

    <ul class="flex flex-wrap gap-x-5 gap-y-1 text-xs text-on-surface">
      <li>
        {{ t('transfers.obligations.remaining') }}:
        <strong>{{ money(getObligationRemainingTotal(obligation)) }}</strong>
      </li>
      <li v-if="overdue > 0" class="text-error">
        {{ t('transfers.obligations.overdue') }}: <strong>{{ money(overdue) }}</strong>
      </li>
      <li v-if="interest > 0">
        {{ t('transfers.obligations.interest') }}: <strong>{{ money(interest) }}</strong>
      </li>
      <li>
        {{ t('transfers.obligations.renegotiationsUsed', { count: obligation.renegotiationCount }) }}
      </li>
      <li v-if="notices > 0" class="font-semibold">
        {{ t('transfers.obligations.noticesDelivered', { count: notices }) }}
      </li>
      <li v-if="obligation.patienceDeadline">
        {{
          t('transfers.obligations.patienceDeadline', {
            date: formatGameDate(obligation.patienceDeadline),
          })
        }}
      </li>
    </ul>

    <p
      v-if="obligation.legalCase"
      class="flex flex-wrap justify-between gap-2 px-3 py-2 rounded-lg text-xs text-on-surface"
      :class="obligation.legalCase.status === 'ruled' ? 'bg-error/10' : 'bg-surface-container'"
    >
      <strong>
        {{
          t(`transfers.obligations.legalCase.${obligation.legalCase.jurisdiction}`, {
            country: obligation.legalCase.countryCode ?? '—',
          })
        }}
      </strong>
      <span>{{ caseText }}</span>
    </p>

    <ul class="flex flex-col">
      <li
        v-for="item in obligation.installments"
        :key="item.id"
        class="flex flex-wrap items-center gap-x-4 gap-y-2 py-2 border-t border-outline-variant/15 text-xs text-on-surface"
      >
        <span class="font-data-mono">{{ formatGameDate(item.dueDate) }}</span>
        <span>
          <strong class="font-data-mono text-sm">
            {{ money(getInstallmentTotalDue(item)) }}
          </strong>
          <span v-if="item.accruedInterest > 0" class="text-on-surface-variant">
            (+{{ money(item.accruedInterest) }})
          </span>
        </span>
        <span class="ml-auto text-on-surface-variant">
          {{ t(`transfers.obligations.installmentStatus.${item.status}`) }}
        </span>
        <BaseButton
          v-if="canManage && item.status === 'scheduled'"
          @click="$emit('pay', item.id)"
        >
          {{ t('transfers.obligations.payInstallment') }}
        </BaseButton>
      </li>
    </ul>

    <BaseButton
      v-if="canRenegotiate"
      variant="ghost"
      class="self-end"
      @click="$emit('renegotiate')"
    >
      {{ t('transfers.obligations.renegotiate') }}
    </BaseButton>
  </article>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import type { TransferObligation } from '@eleven/shared-types'
import {
  getInstallmentTotalDue,
  getObligationOverdueTotal,
  getObligationRemainingTotal,
  MAX_TRANSFER_RENEGOTIATIONS,
} from '@eleven/simulation-engine'
import BaseButton from '@/components/base/BaseButton.vue'
import BasePill from '@/components/base/BasePill.vue'
import { formatGameDate } from '@/utils/gameText'
import { currencyOfDeal, formatOriginalMoney } from '@/utils/money'

const props = defineProps<{
  obligation: TransferObligation
  playerName: string
  debtorName: string
  creditorName: string
  currentDate: string
  /** The managed club owes this debt and the career mode deals with money. */
  canManage: boolean
}>()

defineEmits<{ pay: [installmentId: string]; renegotiate: [] }>()

const { t } = useI18n()
const money = (euros: number) =>
  formatOriginalMoney(
    euros,
    currencyOfDeal(props.obligation.debtorClubId, props.obligation.creditorClubId),
  )

const overdue = computed(() => getObligationOverdueTotal(props.obligation, props.currentDate))
const interest = computed(() =>
  props.obligation.installments.reduce((sum, item) => sum + item.accruedInterest, 0),
)
const notices = computed(
  () => props.obligation.notices.filter((notice) => notice.deliveredAt).length,
)
const canRenegotiate = computed(
  () =>
    props.canManage &&
    props.obligation.status === 'overdue' &&
    props.obligation.renegotiationCount < MAX_TRANSFER_RENEGOTIATIONS,
)
const caseText = computed(() => {
  const legalCase = props.obligation.legalCase
  if (!legalCase) return ''
  if (legalCase.status === 'filed') {
    const date = formatGameDate(legalCase.rulingDate)
    return t('transfers.obligations.legalCase.filed', { date })
  }
  const isAdverse = legalCase.status === 'ruled' && legalCase.ruling === 'adverse'
  return t(`transfers.obligations.legalCase.${isAdverse ? 'adverse' : 'closed'}`)
})
</script>
