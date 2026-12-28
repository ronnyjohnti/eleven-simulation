<template>
  <SearchSelector
    v-model="country"
    :label="label ?? t('patchEditor.catalog.country')"
    :options="options"
    :selected-id="selectedId"
    :placeholder="emptyLabel || t('searchSelector.choose')"
    :clear-label="emptyLabel"
  >
    <template #icon="{ option }"><CountryFlag :country="option.id" /></template>
  </SearchSelector>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useCountryName } from '@/composables/useCountryName'
import { COUNTRIES, countryIso2 } from '@/utils/countries'
import CountryFlag from './CountryFlag.vue'
import SearchSelector from './SearchSelector.vue'

defineProps<{
  label?: string
  /** What having no country means; without it, one is required. */
  emptyLabel?: string
}>()
const country = defineModel<string | undefined>({ required: true })

const { t } = useI18n()
const countryName = useCountryName()

const options = computed(() =>
  COUNTRIES.map((id) => ({ id, name: countryName(id) })).sort((a, b) =>
    a.name.localeCompare(b.name),
  ),
)
/** The same country may be written with two or three letters. */
const selectedId = computed(() => {
  const iso2 = countryIso2(country.value)
  return iso2 ? COUNTRIES.find((id) => countryIso2(id) === iso2) : undefined
})
</script>
