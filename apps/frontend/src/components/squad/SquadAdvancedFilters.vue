<template>
  <div class="bg-surface-container-low rounded-xl p-5 border border-outline-variant/20 shadow-md flex flex-col gap-4">
    <!-- Header -->
    <div class="flex items-center justify-between pb-3 border-b border-outline-variant/15">
      <div class="flex items-center gap-2">
        <span class="material-symbols-outlined text-secondary text-[20px]">tune</span>
        <h3 class="font-headline-sm text-sm font-semibold text-on-surface">
          {{ t('squad.filters.title') }}
        </h3>
        <span class="text-xs text-on-surface-variant font-label-xs">
          ({{ t('squad.filters.activeMatchesCount', { filtered: filteredCount, total: totalCount }) }})
        </span>
      </div>

      <button
        type="button"
        class="text-xs font-label-md text-primary hover:text-primary/80 transition-colors flex items-center gap-1 cursor-pointer"
        @click="resetFilters"
      >
        <span class="material-symbols-outlined text-[16px]">restart_alt</span>
        <span>{{ t('squad.filters.reset') }}</span>
      </button>
    </div>

    <!-- Filter Grid -->
    <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      <!-- Age Range Filter -->
      <div class="flex flex-col gap-1.5">
        <label class="font-label-xs text-xs text-on-surface-variant flex items-center justify-between">
          <span>{{ t('squad.filters.age') }}</span>
          <span class="font-data-mono text-primary font-bold">
            {{ modelValue.minAge }} - {{ modelValue.maxAge }}
          </span>
        </label>
        <div class="flex items-center gap-2">
          <input
            :value="modelValue.minAge"
            type="number"
            min="15"
            max="45"
            class="w-1/2 bg-surface-container-highest px-3 py-1.5 rounded-lg text-xs font-data-mono text-on-surface border border-outline-variant/20 focus:outline-none focus:ring-1 focus:ring-primary"
            :placeholder="t('squad.filters.minAge', { val: 16 })"
            @input="updateMinAge(($event.target as HTMLInputElement).valueAsNumber)"
          />
          <span class="text-outline text-xs">-</span>
          <input
            :value="modelValue.maxAge"
            type="number"
            min="15"
            max="45"
            class="w-1/2 bg-surface-container-highest px-3 py-1.5 rounded-lg text-xs font-data-mono text-on-surface border border-outline-variant/20 focus:outline-none focus:ring-1 focus:ring-primary"
            :placeholder="t('squad.filters.maxAge', { val: 40 })"
            @input="updateMaxAge(($event.target as HTMLInputElement).valueAsNumber)"
          />
        </div>
      </div>

      <!-- Rating / OVR Filter -->
      <div class="flex flex-col gap-1.5">
        <label class="font-label-xs text-xs text-on-surface-variant flex items-center justify-between">
          <span>{{ t('squad.filters.rating') }}</span>
          <span class="font-data-mono text-secondary font-bold">
            &ge; {{ modelValue.minOverall }}
          </span>
        </label>
        <div class="flex items-center gap-3">
          <input
            :value="modelValue.minOverall"
            type="range"
            min="40"
            max="95"
            step="1"
            class="w-full accent-secondary cursor-pointer h-1.5 bg-surface-container-highest rounded-lg"
            @input="updateMinOverall(($event.target as HTMLInputElement).valueAsNumber)"
          />
          <span class="font-data-mono text-xs text-on-surface w-6 text-right font-bold">
            {{ modelValue.minOverall }}
          </span>
        </div>
      </div>

      <!-- Preferred Foot Filter -->
      <div class="flex flex-col gap-1.5">
        <label class="font-label-xs text-xs text-on-surface-variant">
          {{ t('squad.filters.foot') }}
        </label>
        <select
          :value="modelValue.foot"
          class="bg-surface-container-highest px-3 py-1.5 rounded-lg text-xs font-body-sm text-on-surface border border-outline-variant/20 focus:outline-none focus:ring-1 focus:ring-primary cursor-pointer"
          @change="updateFoot(($event.target as HTMLSelectElement).value as any)"
        >
          <option value="all">{{ t('squad.filters.allFeet') }}</option>
          <option value="right">{{ t('squad.filters.rightFoot') }}</option>
          <option value="left">{{ t('squad.filters.leftFoot') }}</option>
          <option value="both">{{ t('squad.filters.bothFeet') }}</option>
        </select>
      </div>

      <!-- Condition / Status Filter -->
      <div class="flex flex-col gap-1.5">
        <label class="font-label-xs text-xs text-on-surface-variant">
          {{ t('squad.filters.condition') }}
        </label>
        <select
          :value="modelValue.condition"
          class="bg-surface-container-highest px-3 py-1.5 rounded-lg text-xs font-body-sm text-on-surface border border-outline-variant/20 focus:outline-none focus:ring-1 focus:ring-primary cursor-pointer"
          @change="updateCondition(($event.target as HTMLSelectElement).value as any)"
        >
          <option value="all">{{ t('squad.filters.allConditions') }}</option>
          <option value="fit">{{ t('squad.filters.fitOnly') }}</option>
          <option value="alert">{{ t('squad.filters.alertOnly') }}</option>
          <option value="injured">{{ t('squad.filters.injuredOnly') }}</option>
        </select>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n'

export interface SquadFiltersState {
  minAge: number
  maxAge: number
  minOverall: number
  foot: 'all' | 'right' | 'left' | 'both'
  condition: 'all' | 'fit' | 'alert' | 'injured'
  contract: 'all' | 'expiringSoon'
}

const props = defineProps<{
  modelValue: SquadFiltersState
  totalCount: number
  filteredCount: number
}>()

const emit = defineEmits<{
  (e: 'update:modelValue', value: SquadFiltersState): void
}>()

const { t } = useI18n()

function updateMinAge(val: number): void {
  const safeVal = isNaN(val) ? 15 : Math.min(Math.max(15, val), props.modelValue.maxAge)
  emit('update:modelValue', { ...props.modelValue, minAge: safeVal })
}

function updateMaxAge(val: number): void {
  const safeVal = isNaN(val) ? 45 : Math.max(Math.min(45, val), props.modelValue.minAge)
  emit('update:modelValue', { ...props.modelValue, maxAge: safeVal })
}

function updateMinOverall(val: number): void {
  const safeVal = isNaN(val) ? 40 : Math.min(Math.max(40, val), 99)
  emit('update:modelValue', { ...props.modelValue, minOverall: safeVal })
}

function updateFoot(foot: 'all' | 'right' | 'left' | 'both'): void {
  emit('update:modelValue', { ...props.modelValue, foot })
}

function updateCondition(condition: 'all' | 'fit' | 'alert' | 'injured'): void {
  emit('update:modelValue', { ...props.modelValue, condition })
}

function resetFilters(): void {
  emit('update:modelValue', {
    minAge: 15,
    maxAge: 45,
    minOverall: 40,
    foot: 'all',
    condition: 'all',
    contract: 'all',
  })
}
</script>
