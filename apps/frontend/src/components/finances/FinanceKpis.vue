<template>
  <div class="grid grid-cols-2 xl:grid-cols-4 gap-4">
    <KpiTile
      :label="t('finances.balance')"
      icon="account_balance"
      :value="formatMoney(finances.balance)"
      :hint="
        projection.weeksLeft > 0
          ? t('finances.kpis.seasonEnd', { value: formatMoney(projection.finalBalance) })
          : t('finances.kpis.seasonOver')
      "
    />
    <KpiTile
      :label="t('finances.kpis.weeklyNet')"
      icon="trending_up"
      :value="formatSignedMoney(projection.weeklyNet)"
      :hint="t('finances.kpis.weeklyNetHint')"
    />
    <KpiTile
      :label="t('finances.kpis.wages')"
      icon="payments"
      :value="formatMonthlyWage(projection.weeklyWages)"
      :hint="t('finances.kpis.wagesHint', { value: formatMonthlyWage(projection.wageLimit) })"
    />
    <KpiTile
      :label="t('finances.transferBudget')"
      icon="swap_horiz"
      :value="formatMoney(transferBudget?.available ?? 0)"
      :hint="
        t('finances.kpis.transferBudget', {
          year: transferBudget?.year,
          total: formatMoney(finances.transferBudget),
          debt: formatMoney(debt),
        })
      "
    />
  </div>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import type { ClubFinances } from '@eleven/shared-types'
import KpiTile from '@/components/app/KpiTile.vue'
import { useTransferBudget } from '@/composables/useTransferBudget'
import type { FinanceProjection } from '@/utils/finances'
import { formatMonthlyWage } from '@/utils/gameText'
import { formatMoney, formatSignedMoney } from '@/utils/money'

defineProps<{ finances: ClubFinances; projection: FinanceProjection; debt: number }>()

const { t } = useI18n()
const { currentYear: transferBudget } = useTransferBudget()
</script>
