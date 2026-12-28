<template>
  <SearchSelector
    :label="label"
    :model-value="modelValue"
    :options="options"
    :placeholder="placeholder || t('finances.stadiums.choose')"
    @update:model-value="$emit('update:modelValue', $event)"
  >
    <template #icon="{ option }"><CountryFlag :country="option.countryCode ?? ''" /></template>
  </SearchSelector>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import CountryFlag from '@/components/app/CountryFlag.vue'
import SearchSelector from '@/components/app/SearchSelector.vue'
import { usePatchEditorContext } from '@/composables/usePatchEditor'

const props = defineProps<{
  label: string
  modelValue?: string | undefined
  placeholder?: string
  /** Its stadiums come first. */
  countryCode?: string | undefined
  except?: string[]
}>()
defineEmits<{ 'update:modelValue': [id: string] }>()

const { t } = useI18n()
const { venues } = usePatchEditorContext()

const options = computed(() => {
  const isAway = (country: string | undefined) => Number(country !== props.countryCode)
  return venues.value
    .filter(({ id }) => !props.except?.includes(id))
    .sort(
      (a, b) =>
        isAway(a.countryCode) - isAway(b.countryCode) || a.name.localeCompare(b.name),
    )
})
</script>
