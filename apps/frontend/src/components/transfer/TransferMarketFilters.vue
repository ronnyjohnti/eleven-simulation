<template>
  <section class="bg-surface-container-low border border-outline-variant rounded-lg p-4 flex flex-col gap-3">
    <!-- Top Row: Search and Position Quadrant Quick Chips -->
    <div class="flex flex-col xl:flex-row gap-3 items-stretch xl:items-center justify-between">
      <!-- Search input -->
      <div class="relative flex-1">
        <span class="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-outline text-[18px]">
          search
        </span>
        <input
          :value="filters.query"
          type="text"
          :placeholder="t('common.search') + '...'"
          class="w-full bg-surface-container border border-outline-variant rounded-lg pl-9 pr-4 py-2 text-body-sm text-on-surface placeholder:text-outline focus:outline-none focus:border-primary transition-colors"
          @input="updateField('query', ($event.target as HTMLInputElement).value)"
        />
      </div>

      <!-- Tactical Position Quadrant Chips -->
      <div class="flex items-center gap-1.5 bg-surface-container p-1 rounded-lg border border-outline-variant overflow-x-auto">
        <button
          type="button"
          class="px-2.5 py-1 rounded text-label-xs font-label-xs font-bold transition-all"
          :class="!filters.position ? 'bg-primary text-on-primary shadow-sm' : 'text-on-surface-variant hover:text-on-surface'"
          @click="updateField('position', '')"
        >
          {{ t('transfers.filters.allPositions') }}
        </button>

        <button
          type="button"
          class="px-2.5 py-1 rounded text-label-xs font-label-xs font-bold transition-all"
          :class="filters.position === 'GK' ? 'bg-[var(--color-position-goalkeeper)] text-black shadow-sm' : 'text-[color-mix(in_srgb,var(--color-position-goalkeeper)_var(--position-text-strength),var(--position-text-shade))] bg-[var(--color-position-goalkeeper)]/10 hover:bg-[var(--color-position-goalkeeper)]/20'"
          @click="updateField('position', filters.position === 'GK' ? '' : 'GK')"
        >
          {{ t('transfers.quadrants.gk') }}
        </button>

        <button
          type="button"
          class="px-2.5 py-1 rounded text-label-xs font-label-xs font-bold transition-all"
          :class="isDefActive ? 'bg-[var(--color-position-defense)] text-black shadow-sm' : 'text-[color-mix(in_srgb,var(--color-position-defense)_var(--position-text-strength),var(--position-text-shade))] bg-[var(--color-position-defense)]/10 hover:bg-[var(--color-position-defense)]/20'"
          @click="toggleQuadrant('def')"
        >
          {{ t('transfers.quadrants.def') }}
        </button>

        <button
          type="button"
          class="px-2.5 py-1 rounded text-label-xs font-label-xs font-bold transition-all"
          :class="isMidActive ? 'bg-[var(--color-position-midfield)] text-black shadow-sm' : 'text-[color-mix(in_srgb,var(--color-position-midfield)_var(--position-text-strength),var(--position-text-shade))] bg-[var(--color-position-midfield)]/10 hover:bg-[var(--color-position-midfield)]/20'"
          @click="toggleQuadrant('mid')"
        >
          {{ t('transfers.quadrants.mid') }}
        </button>

        <button
          type="button"
          class="px-2.5 py-1 rounded text-label-xs font-label-xs font-bold transition-all"
          :class="isAttActive ? 'bg-[var(--color-position-attack)] text-black shadow-sm' : 'text-[color-mix(in_srgb,var(--color-position-attack)_var(--position-text-strength),var(--position-text-shade))] bg-[var(--color-position-attack)]/10 hover:bg-[var(--color-position-attack)]/20'"
          @click="toggleQuadrant('att')"
        >
          {{ t('transfers.quadrants.att') }}
        </button>
      </div>
    </div>

    <!-- Detailed Filters Row -->
    <div class="flex flex-wrap items-center gap-2 pt-1 border-t border-outline-variant/50">
      <!-- Specific Position -->
      <select
        :value="filters.position"
        class="bg-surface-container border border-outline-variant text-body-sm text-on-surface rounded-lg px-2.5 py-1.5 focus:border-primary focus:outline-none"
        @change="updateField('position', ($event.target as HTMLSelectElement).value as PositionCode | '')"
      >
        <option value="">{{ t('transfers.filters.position') }}: {{ t('transfers.filters.allPositions') }}</option>
        <option v-for="pos in positionOptions" :key="pos" :value="pos">{{ pos }}</option>
      </select>

      <!-- Club -->
      <div class="w-56">
        <ClubSelect
          :model-value="filters.clubId"
          :label="t('transfers.filters.club')"
          :clubs="clubs"
          :others="[{ id: FREE_AGENTS, name: t('player.freeAgent') }]"
          :placeholder="`${t('transfers.filters.club')}: ${t('transfers.filters.allClubs')}`"
          :clear-label="t('transfers.filters.allClubs')"
          @update:model-value="updateField('clubId', $event)"
        />
      </div>

      <!-- Nationality -->
      <div class="w-48">
        <CountrySelector
          :model-value="filters.country"
          :label="t('transfers.filters.country')"
          :empty-label="`${t('transfers.filters.country')}: ${t('transfers.filters.allCountries')}`"
          @update:model-value="updateField('country', $event ?? '')"
        />
      </div>

      <label
        class="flex items-center gap-2 px-2.5 py-1.5 rounded-lg border border-outline-variant bg-surface-container text-body-sm text-on-surface cursor-pointer"
        :title="t('transfers.filters.endingContractHint')"
      >
        <input
          type="checkbox"
          class="accent-primary"
          :checked="filters.endingContract"
          @change="updateField('endingContract', !filters.endingContract)"
        />
        {{ t('transfers.filters.endingContract') }}
      </label>

      <!-- Age range -->
      <div class="flex items-center gap-1 bg-surface-container px-2 py-1 rounded-lg border border-outline-variant">
        <span class="text-label-xs text-outline">{{ t('squad.columns.age') }}:</span>
        <input
          :value="filters.minAge ?? ''"
          type="number"
          min="15"
          max="45"
          :placeholder="t('transfers.minimum')"
          class="w-12 bg-transparent text-body-sm text-on-surface text-center focus:outline-none"
          @input="updateNumericField('minAge', ($event.target as HTMLInputElement).value)"
        />
        <span class="text-outline text-xs">-</span>
        <input
          :value="filters.maxAge ?? ''"
          type="number"
          min="15"
          max="45"
          :placeholder="t('transfers.maximum')"
          class="w-12 bg-transparent text-body-sm text-on-surface text-center focus:outline-none"
          @input="updateNumericField('maxAge', ($event.target as HTMLInputElement).value)"
        />
      </div>

      <!-- OVR range -->
      <div class="flex items-center gap-1 bg-surface-container px-2 py-1 rounded-lg border border-outline-variant">
        <span class="text-label-xs text-outline">OVR:</span>
        <input
          :value="filters.minOvr ?? ''"
          type="number"
          min="0"
          max="99"
          :placeholder="t('transfers.minimum')"
          class="w-12 bg-transparent text-body-sm text-on-surface text-center focus:outline-none"
          @input="updateNumericField('minOvr', ($event.target as HTMLInputElement).value)"
        />
        <span class="text-outline text-xs">-</span>
        <input
          :value="filters.maxOvr ?? ''"
          type="number"
          min="0"
          max="99"
          :placeholder="t('transfers.maximum')"
          class="w-12 bg-transparent text-body-sm text-on-surface text-center focus:outline-none"
          @input="updateNumericField('maxOvr', ($event.target as HTMLInputElement).value)"
        />
      </div>

      <AmountRangeFilter
        :label="t('transfers.filters.value', { currency: currencySymbol(displayCurrency) })"
        :min="filters.minValue"
        :max="filters.maxValue"
        :unit="1_000_000"
        @update:min="updateField('minValue', $event)"
        @update:max="updateField('maxValue', $event)"
      />
      <AmountRangeFilter
        :label="t('transfers.filters.wage', { currency: currencySymbol(displayCurrency) })"
        :min="filters.minWage"
        :max="filters.maxWage"
        :unit="1_000"
        @update:min="updateField('minWage', $event)"
        @update:max="updateField('maxWage', $event)"
      />

      <!-- Reset button -->
      <button
        v-if="hasActiveFilters"
        type="button"
        class="ml-auto px-3 py-1.5 bg-surface-container hover:bg-surface-container-high text-on-surface-variant hover:text-on-surface text-label-xs font-label-xs rounded-lg transition-colors flex items-center gap-1 border border-outline-variant"
        @click="emit('reset')"
      >
        <span class="material-symbols-outlined text-[14px]">filter_alt_off</span>
        <span>{{ t('transfers.filters.clear') }}</span>
      </button>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import type { Club, PositionCode } from '@eleven/shared-types'
import CountrySelector from '@/components/app/CountrySelector.vue'
import ClubSelect from '@/components/app/ClubSelect.vue'
import { currencySymbol, displayCurrency } from '@/utils/money'
import AmountRangeFilter from './AmountRangeFilter.vue'
import { FREE_AGENTS, type TransferMarketFilters } from '@/utils/transferMarketFilters'

const props = defineProps<{
  filters: TransferMarketFilters
  clubs: Club[]
  hasActiveFilters: boolean
}>()

const emit = defineEmits<{
  (e: 'update:filters', value: TransferMarketFilters): void
  (e: 'reset'): void
}>()

const { t } = useI18n()

const positionOptions: PositionCode[] = [
  'GK',
  'CB',
  'LB',
  'RB',
  'LWB',
  'RWB',
  'CDM',
  'CM',
  'LM',
  'RM',
  'CAM',
  'LW',
  'RW',
  'CF',
  'ST',
]

const isDefActive = computed(() => ['CB', 'LB', 'RB', 'LWB', 'RWB'].includes(props.filters.position))
const isMidActive = computed(() => ['CDM', 'CM', 'LM', 'RM', 'CAM'].includes(props.filters.position))
const isAttActive = computed(() => ['LW', 'RW', 'CF', 'ST'].includes(props.filters.position))

function toggleQuadrant(quad: 'def' | 'mid' | 'att'): void {
  if (quad === 'def') {
    updateField('position', isDefActive.value ? '' : 'CB')
  } else if (quad === 'mid') {
    updateField('position', isMidActive.value ? '' : 'CM')
  } else if (quad === 'att') {
    updateField('position', isAttActive.value ? '' : 'ST')
  }
}

function updateField<K extends keyof TransferMarketFilters>(key: K, value: TransferMarketFilters[K]): void {
  emit('update:filters', {
    ...props.filters,
    [key]: value,
  })
}

function updateNumericField(key: 'minAge' | 'maxAge' | 'minOvr' | 'maxOvr', str: string): void {
  const val = str.trim() === '' ? null : Number(str)
  updateField(key, val)
}
</script>
