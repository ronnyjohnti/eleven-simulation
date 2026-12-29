<template>
  <SectionPanel :title="title" :icon="icon">
    <template #action>
      <strong class="font-data-mono text-base text-primary">{{ headline }}</strong>
    </template>
    <dl class="flex flex-col gap-1.5">
      <div
        v-for="row in rows"
        :key="row.label"
        class="flex items-center justify-between gap-3 p-2 rounded-lg bg-surface-container-high/60 text-xs"
      >
        <dt class="flex items-center gap-2 text-on-surface">
          <span class="material-symbols-outlined text-[16px] text-secondary">{{ row.icon }}</span>
          {{ row.label }}
        </dt>
        <dd class="font-data-mono font-bold text-on-surface text-right">{{ row.value }}</dd>
      </div>
    </dl>
    <slot />
  </SectionPanel>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import type { CurrencyCode, TransferOffer } from '@eleven/shared-types'
import SectionPanel from '@/components/app/SectionPanel.vue'
import { formatMonthYear } from '@/utils/formatters'
import { offerBonuses } from '@/utils/transferTerms'
import { formatOriginalMoney } from '@/utils/money'

const props = defineProps<{
  offer: TransferOffer
  currency: CurrencyCode
  title: string
  icon: string
  /** What the buyer first offered, before the manager asked for other terms. */
  original?: boolean
}>()

const { t, locale } = useI18n()

const terms = computed(() => (props.original && props.offer.originalTerms) || props.offer)
const headline = computed(() =>
  props.offer.type === 'loan' ? t('transfers.types.loan') : formatOriginalMoney(terms.value.fee, props.currency),
)

const loanRows = computed(() => {
  const loan = props.offer.loan
  if (!loan) return []
  return [
    {
      icon: 'event',
      label: t('inbox.financialBreakdown.loanUntil'),
      value: formatMonthYear(loan.endDate, locale.value),
    },
    {
      icon: 'payments',
      label: t('inbox.financialBreakdown.salaryShare'),
      value: `${Math.round(loan.salaryShare * 100)}%`,
    },
  ]
})

const saleRows = computed(() => {
  const schedule = terms.value.paymentSchedule ?? []
  const hasUpfront = props.original || props.offer.downpayment !== 0
  const later = hasUpfront ? schedule.slice(1) : schedule
  const bonuses = props.original ? [] : offerBonuses(props.offer)
  const sellOn = props.original ? 0 : (props.offer.sellOnClause ?? 0)
  return [
    ...(hasUpfront
      ? [
          {
            icon: 'payments',
            label: t('inbox.financialBreakdown.upfront'),
            value: formatOriginalMoney(schedule[0]?.amount ?? terms.value.fee, props.currency),
          },
        ]
      : []),
    ...later.map((installment, index) => ({
      icon: 'event',
      label: t('inbox.financialBreakdown.installment', { number: index + 1 }),
      value: `${formatOriginalMoney(installment.amount, props.currency)} • ${formatMonthYear(installment.dueDate, locale.value)}`,
    })),
    ...(bonuses.length > 0
      ? bonuses.map((bonus) => ({
          icon: 'military_tech',
          label: t(`inbox.financialBreakdown.bonuses.${bonus.id}`),
          value: formatOriginalMoney(bonus.value, props.currency),
        }))
      : [
          {
            icon: 'military_tech',
            label: t('inbox.financialBreakdown.performanceBonus'),
            value: t('inbox.financialBreakdown.none'),
          },
        ]),
    {
      icon: 'percent',
      label: t('inbox.financialBreakdown.sellOnClause'),
      value: sellOn > 0 ? `${sellOn}%` : t('inbox.financialBreakdown.none'),
    },
  ]
})

const rows = computed(() => (props.offer.type === 'loan' ? loanRows.value : saleRows.value))
</script>
