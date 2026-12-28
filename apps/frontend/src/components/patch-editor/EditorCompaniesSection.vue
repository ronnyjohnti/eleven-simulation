<template>
  <div class="flex flex-col gap-4">
    <EditorFilterBar
      v-model="filters"
      :search-label="t('patchEditor.companies.search')"
      :create-label="t('patchEditor.companies.create')"
      :selects="selects"
      :showing="
        t('patchEditor.companies.showing', { count: shown.length, total: companies.length })
      "
      @create="create"
      @clear="filters = noFilters()"
    />
    <ul class="flex flex-col gap-2">
      <li
        v-for="company in shown"
        :key="company.id"
        :data-company="company.id"
        class="flex flex-wrap items-end gap-3 px-4 py-3 rounded-xl bg-surface-container-low border border-outline-variant/15"
      >
        <label class="field flex-1 min-w-48">
          {{ t('patchEditor.catalog.name') }}
          <input v-model.lazy="company.name" type="text" />
        </label>
        <label class="field w-48">
          {{ t('patchEditor.catalog.type') }}
          <select v-model="company.type">
            <option v-for="type in TYPES" :key="type" :value="type">
              {{ t(`patchEditor.companies.types.${type}`) }}
            </option>
          </select>
        </label>
        <div class="field w-52">
          {{ t('patchEditor.catalog.country') }}
          <CountrySelector
            :model-value="company.countryCode"
            :empty-label="t('patchEditor.companies.anyCountry')"
            @update:model-value="assignOptional(company, 'countryCode', $event || undefined)"
          />
        </div>
        <span class="w-28 pb-2 text-xs text-on-surface-variant">
          {{ t('patchEditor.companies.uses', { count: uses.get(company.id) ?? 0 }) }}
        </span>
        <RowButton
          icon="delete"
          tone="danger"
          :aria-label="t('patchEditor.companies.remove', { name: company.name })"
          @click="uses.get(company.id) ? (removing = company) : remove(company.id)"
        />
      </li>
    </ul>
    <p v-if="shown.length === 0" class="py-10 text-center text-sm text-on-surface-variant">
      {{ t('patchEditor.companies.empty') }}
    </p>
    <ConfirmDialog
      v-if="removing"
      :title="t('patchEditor.catalog.remove')"
      :message="
        t('patchEditor.companies.removeQuestion', {
          name: removing.name,
          count: uses.get(removing.id) ?? 0,
        })
      "
      :confirm-label="t('patchEditor.catalog.remove')"
      @cancel="removing = null"
      @confirm="remove(removing.id)"
    />
  </div>
</template>

<script setup lang="ts">
import { computed, ref, shallowRef } from 'vue'
import { useI18n } from 'vue-i18n'
import type { Company, CompanyType } from '@eleven/shared-types'
import ConfirmDialog from '@/components/app/ConfirmDialog.vue'
import CountrySelector from '@/components/app/CountrySelector.vue'
import RowButton from '@/components/app/RowButton.vue'
import { useCountryOptions } from '@/composables/useCountryName'
import { usePatchEditorContext } from '@/composables/usePatchEditor'
import { companyUses, removeCompany } from '@/services/patch-records'
import { searchable } from '@/utils/careers'
import { assignOptional } from '@/utils/optional'
import EditorFilterBar from './EditorFilterBar.vue'

const TYPES: CompanyType[] = ['brand', 'supplier', 'tv', 'investor']
const noFilters = () => ({ search: '', type: '', country: '' })

const { t } = useI18n()
const { payload, companies, touch } = usePatchEditorContext()

const filters = ref(noFilters())
const removing = shallowRef<Company | null>(null)
const uses = computed(() => companyUses(payload))

const shown = computed(() => {
  const { search, type, country } = filters.value
  const term = searchable(search.trim())
  return companies.value.filter(
    (company) =>
      searchable(company.name).includes(term) &&
      (!type || company.type === type) &&
      (!country || company.countryCode === country),
  )
})

const countries = useCountryOptions(() => companies.value.map(({ countryCode }) => countryCode))
const selects = computed(() => [
  {
    key: 'type',
    label: t('patchEditor.catalog.type'),
    options: TYPES.map((value) => ({ value, label: t(`patchEditor.companies.types.${value}`) })),
  },
  { key: 'country', label: t('patchEditor.catalog.country'), options: countries.value },
])

/** The new one comes first, with the type of the filter, which would hide it otherwise. */
function create() {
  const type = (filters.value.type || 'brand') as CompanyType
  filters.value = { ...noFilters(), type: filters.value.type }
  payload.database!.companies = [
    { id: `company-${Date.now()}`, name: t('patchEditor.companies.new'), type },
    ...companies.value,
  ]
}

function remove(id: string) {
  removeCompany(payload, id)
  removing.value = null
  touch()
}
</script>

<style scoped src="./editor-fields.css"></style>
