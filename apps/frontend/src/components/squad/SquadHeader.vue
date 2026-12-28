<template>
  <div class="flex flex-col xl:flex-row xl:items-end justify-between gap-4">
    <div class="flex flex-col gap-1.5">
      <div class="flex items-center gap-2">
        <span class="px-2 py-0.5 rounded-lg bg-surface-container-high text-primary font-label-xs text-xs uppercase tracking-wider flex items-center gap-1.5">
          <span class="w-1.5 h-1.5 rounded-full bg-primary animate-pulse" />
          {{ t('squad.seasonSquadBadge', { season: seasonLabel }) }}
        </span>
        <span class="text-outline font-label-xs text-xs">•</span>
        <span class="text-on-surface-variant font-label-xs text-xs">
          {{ label }}<template v-if="change"> ({{ change }})</template>
        </span>
      </div>
      <h1 class="font-headline-lg text-2xl lg:text-3xl text-on-surface tracking-tight font-semibold">
        {{ t('squad.squadCount', { count }) }}
      </h1>
    </div>

    <!-- Action Buttons -->
    <div class="flex flex-wrap items-center gap-3">
      <button
        type="button"
        class="flex items-center gap-2 px-4 py-2 rounded-xl bg-surface-container-high hover:bg-surface-container-highest text-on-surface transition-colors font-label-md text-xs cursor-pointer"
        @click="$emit('assign-numbers')"
      >
        <span class="material-symbols-outlined text-[18px] text-primary">format_list_numbered</span>
        <span>{{ t('squad.squadActions.assignNumbers') }}</span>
      </button>
      <button
        type="button"
        class="flex items-center gap-2 px-4 py-2 rounded-xl bg-surface-container-high hover:bg-surface-container-highest text-on-surface transition-colors font-label-md text-xs cursor-pointer"
        @click="$emit('define-training')"
      >
        <span class="material-symbols-outlined text-[18px] text-tertiary-container">model_training</span>
        <span>{{ t('squad.squadActions.defineTraining') }}</span>
      </button>
      <button
        type="button"
        class="flex items-center gap-2 px-4 py-2 rounded-xl bg-surface-container-high hover:bg-surface-container-highest text-on-surface transition-colors font-label-md text-xs cursor-pointer"
        @click="$emit('toggle-filters')"
      >
        <span class="material-symbols-outlined text-[18px] text-secondary">tune</span>
        <span>{{ t('squad.squadActions.advancedFilters') }}</span>
      </button>
      <button
        type="button"
        class="flex items-center gap-2 px-4 py-2 rounded-xl bg-surface-container-high hover:bg-surface-container-highest text-on-surface transition-colors font-label-md text-xs cursor-pointer"
        @click="$emit('download-report')"
      >
        <span class="material-symbols-outlined text-[18px]">download</span>
        <span>{{ t('squad.squadActions.squadReport') }}</span>
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { useTransferWindow } from '@/composables/useTransferWindow'

defineProps<{
  seasonLabel: string
  count: number
}>()

defineEmits<{
  (e: 'assign-numbers'): void
  (e: 'define-training'): void
  (e: 'toggle-filters'): void
  (e: 'download-report'): void
}>()

const { t } = useI18n()
const { label, change } = useTransferWindow()
</script>
