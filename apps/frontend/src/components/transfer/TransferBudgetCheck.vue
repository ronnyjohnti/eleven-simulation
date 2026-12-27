<template>
  <div class="p-3 rounded-lg bg-surface-container border border-outline-variant flex flex-col gap-3">
    <span class="text-label-xs uppercase text-outline">{{ t('transfers.budget.title') }}</span>
    <div v-for="item in years" :key="item.year" class="flex flex-col gap-1.5">
      <div class="flex flex-wrap items-baseline justify-between gap-x-3 text-body-sm">
        <strong class="text-on-surface">{{ item.year }}</strong>
        <span :class="item.fits ? 'text-on-surface-variant' : 'text-error'">
          {{
            t(item.fits ? 'transfers.budget.fits' : 'transfers.budget.exceeds', {
              required: formatCurrencyBRL(item.required),
              available: formatCurrencyBRL(item.available),
            })
          }}
        </span>
      </div>
      <MeterBar
        :value="Math.min(item.required, item.available)"
        :max="Math.max(1, item.available)"
        :level="item.fits ? 'secure' : 'critical'"
      />
    </div>
    <p v-if="years.some((item) => !item.fits)" class="text-body-sm text-error" role="alert">
      {{ t('transfers.budget.advice') }}
    </p>
  </div>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import type { ScheduleBudgetYear } from '@eleven/simulation-engine'
import MeterBar from '@/components/app/MeterBar.vue'
import { formatCurrencyBRL } from '@/utils/formatters'

defineProps<{ years: ScheduleBudgetYear[] }>()

const { t } = useI18n()
</script>
