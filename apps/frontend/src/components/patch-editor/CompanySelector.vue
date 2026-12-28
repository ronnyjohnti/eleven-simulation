<template>
  <SearchSelector
    :label="label"
    :model-value="modelValue"
    :options="options"
    :placeholder="placeholder || t('patchEditor.companies.choose')"
    :clear-label="emptyLabel"
    @update:model-value="$emit('update:modelValue', $event)"
  >
    <template #icon="{ option }">
      <CountryFlag v-if="option.countryCode" :country="option.countryCode" />
      <span v-else class="material-symbols-outlined text-[16px]">public</span>
    </template>
  </SearchSelector>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import type { CompanyType } from '@eleven/shared-types'
import CountryFlag from '@/components/app/CountryFlag.vue'
import SearchSelector from '@/components/app/SearchSelector.vue'
import { usePatchEditorContext } from '@/composables/usePatchEditor'

const props = withDefaults(
  defineProps<{
    label: string
    /** The kinds of company that make sense here. */
    types: CompanyType[]
    modelValue?: string | undefined
    placeholder?: string
    emptyLabel?: string | undefined
    except?: string[]
  }>(),
  { modelValue: '', placeholder: '', emptyLabel: undefined, except: () => [] },
)
defineEmits<{ 'update:modelValue': [id: string] }>()

const { t } = useI18n()
const { companies } = usePatchEditorContext()

const options = computed(() =>
  companies.value
    .filter(({ id, type }) => props.types.includes(type) && !props.except.includes(id))
    .sort((a, b) => a.name.localeCompare(b.name)),
)
</script>
