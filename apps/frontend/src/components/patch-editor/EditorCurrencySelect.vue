<template>
  <select v-model="value" :aria-label="t('patchEditor.currency')">
    <option v-for="code in CURRENCIES" :key="code" :value="code">
      {{ currencyLabel(code) }}
    </option>
  </select>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import type { CurrencyCode } from '@eleven/shared-types'
import { CURRENCIES, currencyOfCountry } from '@eleven/simulation-engine'
import { currencySymbol } from '@/utils/money'

const props = defineProps<{ country: string }>()
/** Without a choice, the currency of the country. */
const model = defineModel<CurrencyCode | undefined>({ required: true })

const { t } = useI18n()
const value = computed({
  get: () => model.value ?? currencyOfCountry(props.country),
  set: (code) => (model.value = code),
})

function currencyLabel(code: CurrencyCode): string {
  const symbol = currencySymbol(code)
  return symbol === code ? code : `${code} (${symbol})`
}
</script>

<style scoped src="./editor-fields.css"></style>
