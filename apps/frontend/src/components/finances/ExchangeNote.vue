<template>
  <p class="text-xs text-on-surface-variant">
    {{
      t(exchange.source === 'live' ? 'finances.exchange.live' : 'finances.exchange.table', {
        rate,
        date: formatGameDate(exchange.date),
      })
    }}
    <a
      :href="RATES_CREDIT_URL"
      target="_blank"
      rel="noopener noreferrer"
      class="text-secondary hover:underline"
      >{{ t('finances.exchange.credit') }}</a
    >
  </p>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { BASE_CURRENCY, FALLBACK_RATES, rateOf } from '@eleven/simulation-engine'
import { RATES_CREDIT_URL } from '@/services/exchange-rates'
import { formatGameDate } from '@/utils/gameText'
import { currencySymbol, currentExchange, displayCurrency } from '@/utils/money'

const { t, n } = useI18n()

const exchange = computed(() => currentExchange.value ?? FALLBACK_RATES)

/** Clubs that already use the euro see the dollar, the currency of most prizes. */
const rate = computed(() => {
  const currency = displayCurrency.value === BASE_CURRENCY ? 'USD' : displayCurrency.value
  const units = rateOf(currency, exchange.value)
  return `${currencySymbol(BASE_CURRENCY)} 1 = ${currencySymbol(currency)} ${n(units, { minimumFractionDigits: 2, maximumFractionDigits: units < 1 ? 3 : 2 })}`
})
</script>
