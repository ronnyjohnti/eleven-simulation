<template>
  <div class="grid grid-cols-2 md:grid-cols-4 gap-4">
    <!-- Tile 1: Folha Salarial -->
    <div class="bg-surface-container-low p-4 rounded-xl flex items-center justify-between shadow-sm border border-outline-variant/15 relative overflow-hidden">
      <div class="flex flex-col">
        <span class="font-label-xs text-[10px] text-outline uppercase tracking-wider font-semibold">
          {{ t('squad.kpi.totalWages') }}
        </span>
        <span class="font-headline-md text-xl text-tertiary-container font-bold mt-1">
          R$ {{ formatCompactNumber(totalWagesMonthly) }}
          <span class="font-label-xs text-xs text-on-surface-variant font-normal">{{ t('squad.kpi.perMonth') }}</span>
        </span>
        <span class="font-label-xs text-[11px] text-primary mt-0.5">
          {{ t('squad.kpi.wagesCap', { pct: 82 }) }}
        </span>
      </div>
      <div class="w-10 h-10 rounded-xl bg-surface-container-highest flex items-center justify-center text-tertiary-container">
        <span class="material-symbols-outlined text-[22px]">payments</span>
      </div>
    </div>

    <!-- Tile 2: Valor do Plantel -->
    <div class="bg-surface-container-low p-4 rounded-xl flex items-center justify-between shadow-sm border border-outline-variant/15 relative overflow-hidden">
      <div class="flex flex-col">
        <span class="font-label-xs text-[10px] text-outline uppercase tracking-wider font-semibold">
          {{ t('squad.kpi.squadValue') }}
        </span>
        <span class="font-headline-md text-xl text-secondary font-bold mt-1">
          R$ {{ formatCompactNumber(totalSquadMarketValue) }}
        </span>
        <span class="font-label-xs text-[11px] text-secondary mt-0.5">
          {{ t('squad.kpi.squadValueRank') }}
        </span>
      </div>
      <div class="w-10 h-10 rounded-xl bg-surface-container-highest flex items-center justify-center text-secondary">
        <span class="material-symbols-outlined text-[22px]">query_stats</span>
      </div>
    </div>

    <!-- Tile 3: Média de Idade -->
    <div class="bg-surface-container-low p-4 rounded-xl flex items-center justify-between shadow-sm border border-outline-variant/15 relative overflow-hidden">
      <div class="flex flex-col">
        <span class="font-label-xs text-[10px] text-outline uppercase tracking-wider font-semibold">
          {{ t('squad.kpi.averageAge') }}
        </span>
        <span class="font-headline-md text-xl text-on-surface font-bold mt-1">
          {{ t('squad.kpi.ageYears', { age: averageAge }) }}
        </span>
        <span class="font-label-xs text-[11px] text-on-surface-variant mt-0.5">
          {{ t('squad.kpi.ageBalance') }}
        </span>
      </div>
      <div class="w-10 h-10 rounded-xl bg-surface-container-highest flex items-center justify-center text-on-surface-variant">
        <span class="material-symbols-outlined text-[22px]">group</span>
      </div>
    </div>

    <!-- Tile 4: Prontidão Física Global -->
    <div class="bg-surface-container-low p-4 rounded-xl flex items-center justify-between shadow-sm border border-outline-variant/15 relative overflow-hidden">
      <div class="flex flex-col">
        <span class="font-label-xs text-[10px] text-outline uppercase tracking-wider font-semibold">
          {{ t('squad.kpi.globalReadiness') }}
        </span>
        <span class="font-headline-md text-xl text-primary font-bold mt-1">
          {{ globalFitnessAverage }}%
        </span>
        <span class="font-label-xs text-[11px] text-primary mt-0.5">
          {{ t('squad.kpi.readinessSummary', { fit: fitCount, alert: alertCount, injured: injuredCount }) }}
        </span>
      </div>
      <div class="w-10 h-10 rounded-xl bg-surface-container-highest flex items-center justify-center text-primary">
        <span class="material-symbols-outlined text-[22px]">favorite</span>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n'

defineProps<{
  totalWagesMonthly: number
  totalSquadMarketValue: number
  averageAge: string
  globalFitnessAverage: number
  fitCount: number
  alertCount: number
  injuredCount: number
}>()

const { t } = useI18n()

function formatCompactNumber(val: number): string {
  if (val >= 1_000_000_000) return `${(val / 1_000_000_000).toFixed(1)}B`
  if (val >= 1_000_000) return `${(val / 1_000_000).toFixed(1)}M`
  if (val >= 1_000) return `${(val / 1_000).toFixed(0)}k`
  return Math.round(val).toString()
}
</script>
