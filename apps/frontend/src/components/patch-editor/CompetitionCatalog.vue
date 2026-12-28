<template>
  <div class="flex flex-col gap-4">
    <div class="flex flex-wrap items-center gap-3">
      <input
        v-model="filters.search"
        type="search"
        class="flex-1 min-w-52"
        :placeholder="t('patchEditor.catalog.search')"
        :aria-label="t('patchEditor.catalog.search')"
      />
      <BaseButton variant="primary" @click="$emit('create')">
        + {{ t('patchEditor.catalog.create') }}
      </BaseButton>
    </div>

    <div class="grid grid-cols-2 md:grid-cols-5 gap-3 p-3 rounded-xl bg-surface-container-low">
      <label v-for="filter in selects" :key="filter.key" class="field">
        {{ t(`patchEditor.catalog.${filter.key}`) }}
        <select v-model="filters[filter.key]">
          <option value="">{{ t('patchEditor.catalog.all') }}</option>
          <option v-for="option in filter.options" :key="option.value" :value="option.value">
            {{ option.label }}
          </option>
        </select>
      </label>
    </div>

    <div class="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-on-surface-variant">
      <span role="status">
        {{ t('patchEditor.catalog.showing', { count: shown.length, total: items.length }) }}
      </span>
      <label v-if="problems > 0 || filters.onlyProblems" class="flex items-center gap-2 cursor-pointer">
        <input v-model="filters.onlyProblems" type="checkbox" />
        {{ t('patchEditor.catalog.onlyProblems', { count: problems }) }}
      </label>
      <button
        v-if="hasFilters"
        type="button"
        class="font-semibold text-primary hover:underline cursor-pointer"
        @click="filters = noFilters()"
      >
        {{ t('patchEditor.catalog.clear') }}
      </button>
    </div>

    <ul class="flex flex-col gap-2">
      <li v-for="item in shown" :key="item.id">
        <CompetitionCatalogRow :item="item" @open="$emit('open', item.id)" />
      </li>
    </ul>
    <p v-if="shown.length === 0" class="py-10 text-center text-sm text-on-surface-variant">
      {{ t('patchEditor.catalog.empty') }}
    </p>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import BaseButton from '@/components/base/BaseButton.vue'
import { useCountryName } from '@/composables/useCountryName'
import { CONTINENTS } from '@/utils/countries'
import {
  DISPUTES,
  filterCatalog,
  noFilters,
  SCOPES,
  type CatalogFilters,
  type CatalogItem,
} from '@/utils/competitionCatalog'
import CompetitionCatalogRow from './CompetitionCatalogRow.vue'

const props = defineProps<{ items: CatalogItem[] }>()
defineEmits<{ open: [id: string]; create: [] }>()
const filters = defineModel<CatalogFilters>('filters', { required: true })

const { t } = useI18n()
const countryName = useCountryName()

const shown = computed(() => filterCatalog(props.items, filters.value))
const problems = computed(() => props.items.filter(({ status }) => !status.isReady).length)
const hasFilters = computed(() => Object.values(filters.value).some(Boolean))

const countries = computed(() =>
  [...new Set(props.items.flatMap(({ country }) => (country ? [country] : [])))]
    .map((value) => ({ value, label: countryName(value) }))
    .sort((a, b) => a.label.localeCompare(b.label)),
)
const options = (group: string, values: readonly string[]) =>
  values.map((value) => ({ value, label: t(`patchEditor.catalog.${group}.${value}`) }))
const selects = computed(
  () =>
    [
      { key: 'type', options: options('types', ['league', 'cup']) },
      { key: 'scope', options: options('scopes', SCOPES) },
      { key: 'continent', options: options('continents', CONTINENTS) },
      { key: 'country', options: countries.value },
      { key: 'dispute', options: options('disputes', DISPUTES) },
    ] as const,
)
</script>

<style scoped src="./editor-fields.css"></style>
