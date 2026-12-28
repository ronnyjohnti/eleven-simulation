<template>
  <div class="flex flex-col gap-4">
    <div class="flex flex-wrap items-center gap-3">
      <input
        :value="filters.search"
        type="search"
        class="flex-1 min-w-52"
        :placeholder="searchLabel"
        :aria-label="searchLabel"
        @input="set('search', $event)"
      />
      <BaseButton v-if="createLabel" variant="primary" @click="$emit('create')">
        + {{ createLabel }}
      </BaseButton>
    </div>

    <div
      class="grid grid-cols-2 gap-3 p-3 rounded-xl bg-surface-container-low md:grid-cols-[repeat(auto-fit,minmax(150px,1fr))]"
    >
      <label v-for="filter in selects" :key="filter.key" class="field">
        {{ filter.label }}
        <select :value="valueOf(filter.key)" @change="set(filter.key, $event)">
          <option value="">{{ t('patchEditor.catalog.all') }}</option>
          <option v-for="option in filter.options" :key="option.value" :value="option.value">
            {{ option.label }}
          </option>
        </select>
      </label>
      <slot name="fields" />
    </div>

    <div class="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-on-surface-variant">
      <span role="status">{{ showing }}</span>
      <slot name="status" />
      <button
        v-if="hasFilters"
        type="button"
        class="font-semibold text-primary hover:underline cursor-pointer"
        @click="$emit('clear')"
      >
        {{ t('patchEditor.catalog.clear') }}
      </button>
    </div>
  </div>
</template>

<script lang="ts">
export interface FilterSelect {
  key: string
  label: string
  options: { value: string; label: string }[]
}
</script>

<script setup lang="ts" generic="Filters extends { search: string }">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import BaseButton from '@/components/base/BaseButton.vue'

defineProps<{
  searchLabel: string
  createLabel?: string | undefined
  selects: FilterSelect[]
  /** How many are shown, of how many. */
  showing: string
}>()
defineEmits<{ create: []; clear: [] }>()
const filters = defineModel<Filters>({ required: true })

const { t } = useI18n()

const hasFilters = computed(() =>
  Object.values(filters.value as Record<string, unknown>).some(
    (value) => value !== '' && value !== undefined && value !== false,
  ),
)
const valueOf = (key: string) => (filters.value as Record<string, unknown>)[key]

function set(key: string, event: Event) {
  const { value } = event.target as HTMLInputElement | HTMLSelectElement
  filters.value = { ...filters.value, [key]: value }
}
</script>

<style scoped src="./editor-fields.css"></style>
