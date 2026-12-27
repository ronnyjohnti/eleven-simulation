<template>
  <section class="flex flex-col gap-4">
    <!-- Window Status & Ban Banner -->
    <div
      v-if="transferBan.active"
      class="p-4 rounded-lg bg-error-container/20 border border-error/50 flex items-center gap-3 text-error"
      role="alert"
    >
      <span class="material-symbols-outlined text-[24px]">gavel</span>
      <div class="flex flex-col">
        <strong class="text-label-md uppercase tracking-wider">{{ t('finances.transferBanActive') }}</strong>
        <span class="text-body-sm">{{ t('transfers.banActive') }}</span>
      </div>
    </div>

    <div
      v-else
      class="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4 p-4 rounded-lg bg-surface-container-low border border-outline-variant"
    >
      <div class="flex items-center gap-3 flex-wrap">
        <div class="flex items-center gap-2 px-3 py-1 rounded bg-primary/10 border border-primary/40 text-primary">
          <span class="w-2.5 h-2.5 rounded-full bg-primary-container animate-pulse"></span>
          <span class="text-label-xs font-label-xs uppercase tracking-wider font-bold">
            {{ t('transfers.windowOpen') }}
          </span>
        </div>
        <span class="text-body-sm font-body-sm text-on-surface-variant">
          {{ t('transfers.windowRemaining', { days: daysRemaining }) }}
        </span>
      </div>

      <div class="flex items-center gap-2 text-label-xs font-label-xs text-secondary">
        <span class="material-symbols-outlined text-[16px]">verified</span>
        <span>TMS Online</span>
      </div>
    </div>

    <!-- 4 Executive Financial KPI Cards -->
    <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      <!-- Card 1: Saldo Líquido -->
      <div class="bg-surface-container-low p-4 rounded-lg border border-outline-variant flex flex-col justify-between">
        <div class="flex items-center justify-between text-on-surface-variant mb-1">
          <span class="text-label-xs font-label-xs uppercase tracking-wider">{{ t('transfers.windowCash') }}</span>
          <span class="material-symbols-outlined text-primary text-[20px]">account_balance</span>
        </div>
        <div class="text-headline-md font-data-mono font-bold text-on-surface tracking-tight">
          {{ formatCurrency(balance) }}
        </div>
        <div class="flex items-center gap-1 mt-2 text-label-xs font-label-xs text-primary">
          <span class="material-symbols-outlined text-[14px]">trending_up</span>
          <span>{{ t('finances.balance') }}</span>
        </div>
      </div>

      <!-- Card 2: Orçamento de Compras -->
      <div class="bg-surface-container-low p-4 rounded-lg border border-outline-variant flex flex-col justify-between">
        <div class="flex items-center justify-between text-on-surface-variant mb-1">
          <span class="text-label-xs font-label-xs uppercase tracking-wider">{{ t('transfers.windowBudget') }}</span>
          <span class="material-symbols-outlined text-secondary text-[20px]">shopping_bag</span>
        </div>
        <div class="text-headline-md font-data-mono font-bold text-secondary tracking-tight">
          {{ formatCurrency(budget?.available ?? 0) }}
        </div>
        <div class="w-full mt-2">
          <MeterBar :value="budget?.available ?? 0" :max="Math.max(1, budget?.budget ?? 0)" />
          <p class="mt-1.5 text-label-xs text-on-surface-variant">
            {{
              t('transfers.budget.ofYear', {
                total: formatCurrency(budget?.budget ?? 0),
                year: budget?.year,
              })
            }}
          </p>
          <p
            v-for="later in laterYears"
            :key="later.year"
            class="text-label-xs text-on-surface-variant"
          >
            {{
              t('transfers.budget.later', {
                year: later.year,
                available: formatCurrency(later.available),
              })
            }}
          </p>
        </div>
      </div>

      <!-- Card 3: Folha Salarial Livre -->
      <div class="bg-surface-container-low p-4 rounded-lg border border-outline-variant flex flex-col justify-between">
        <div class="flex items-center justify-between text-on-surface-variant mb-1">
          <span class="text-label-xs font-label-xs uppercase tracking-wider">{{ t('transfers.windowWage') }}</span>
          <span class="material-symbols-outlined text-tertiary-container text-[20px]">badge</span>
        </div>
        <div class="text-headline-md font-data-mono font-bold text-tertiary-container tracking-tight">
          {{ formatCurrency(availableMonthlyWage) }}
          <span class="text-body-sm font-normal text-on-surface-variant">/{{ t('player.month') }}</span>
        </div>
        <div class="mt-2 text-label-xs font-label-xs text-on-surface-variant">
          {{ t('player.monthlySalary') }}
        </div>
      </div>

      <!-- Card 4: Parcelas Futuras -->
      <div class="bg-surface-container-low p-4 rounded-lg border border-outline-variant flex flex-col justify-between">
        <div class="flex items-center justify-between text-on-surface-variant mb-1">
          <span class="text-label-xs font-label-xs uppercase tracking-wider">{{ t('transfers.windowObligations') }}</span>
          <span class="material-symbols-outlined text-error text-[20px]">history_toggle_off</span>
        </div>
        <div class="text-headline-md font-data-mono font-bold text-on-surface tracking-tight">
          {{ formatCurrency(obligationsTotal) }}
        </div>
        <div class="flex items-center gap-1 mt-2 text-label-xs font-label-xs text-on-surface-variant">
          <span class="material-symbols-outlined text-[14px]">schedule</span>
          <span>{{ t('transfers.tabs.obligations') }}</span>
        </div>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import type { TransferBanStatus } from '@eleven/shared-types'
import MeterBar from '@/components/app/MeterBar.vue'
import { useTransferBudget } from '@/composables/useTransferBudget'
import { formatCompactNumber } from '@/utils/formatters'
import { toMonthlyWage } from '@/utils/gameText'

const props = defineProps<{
  balance: number
  wageBudget: number
  currentWages: number
  obligationsTotal: number
  transferBan: TransferBanStatus
  currentDate?: string | undefined
}>()

const { t } = useI18n()
const { currentYear: budget, laterYears } = useTransferBudget()

const daysRemaining = computed(() => {
  if (!props.currentDate) return 21
  const d = new Date(props.currentDate)
  const month = d.getUTCMonth()
  // European window approximations
  if (month === 0) return Math.max(1, 31 - d.getUTCDate())
  if (month === 6) return Math.max(1, 31 - d.getUTCDate() + 31)
  if (month === 7) return Math.max(1, 31 - d.getUTCDate())
  return 15
})

const availableMonthlyWage = computed(() => {
  const weeklyRoom = Math.max(0, props.wageBudget - props.currentWages)
  return toMonthlyWage(weeklyRoom)
})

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
