<template>
  <div class="flex flex-col gap-4">
    <EditorFilterBar
      v-model="filters"
      :search-label="t('patchEditor.catalog.search')"
      :create-label="t('patchEditor.catalog.create')"
      :selects="selects"
      :showing="t('patchEditor.catalog.showing', { count: shown.length, total: items.length })"
      @create="$emit('create')"
      @clear="filters = noFilters()"
    >
      <template #status>
        <label
          v-if="problems > 0 || filters.onlyProblems"
          class="flex items-center gap-2 cursor-pointer"
        >
          <input v-model="filters.onlyProblems" type="checkbox" />
          {{ t('patchEditor.catalog.onlyProblems', { count: problems }) }}
        </label>
      </template>
    </EditorFilterBar>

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
import { useCountryOptions } from '@/composables/useCountryName'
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
import EditorFilterBar from './EditorFilterBar.vue'

const props = defineProps<{ items: CatalogItem[] }>()
defineEmits<{ open: [id: string]; create: [] }>()
const filters = defineModel<CatalogFilters>('filters', { required: true })

const { t } = useI18n()

const shown = computed(() => filterCatalog(props.items, filters.value))
const problems = computed(() => props.items.filter(({ status }) => !status.isReady).length)

const countries = useCountryOptions(() => props.items.map(({ country }) => country))
const options = (group: string, values: readonly string[]) =>
  values.map((value) => ({ value, label: t(`patchEditor.catalog.${group}.${value}`) }))
const select = (key: string, values: { value: string; label: string }[]) => ({
  key,
  label: t(`patchEditor.catalog.${key}`),
  options: values,
})
const selects = computed(() => [
  select('type', options('types', ['league', 'cup'])),
  select('scope', options('scopes', SCOPES)),
  select('continent', options('continents', CONTINENTS)),
  select('country', countries.value),
  select('dispute', options('disputes', DISPUTES)),
])
</script>
