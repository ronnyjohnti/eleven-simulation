<template>
  <div class="bg-surface-container-low border border-outline-variant rounded p-4 lg:p-6 flex flex-col gap-4 overflow-hidden">
    <div class="flex items-center justify-between pb-3 border-b border-outline-variant/60">
      <h2 class="text-headline-sm font-headline-sm text-on-surface font-bold flex items-center gap-2">
        <span class="material-symbols-outlined text-primary text-[20px]">table_chart</span>
        {{ t('player.seasonHistory') }}
      </h2>
    </div>

    <div v-if="history && history.length > 0" class="overflow-x-auto">
      <table class="w-full text-left border-collapse text-body-sm font-body-sm">
        <thead>
          <tr class="border-b border-outline-variant bg-surface-container-high text-on-surface-variant text-label-xs font-label-xs uppercase tracking-wider">
            <th class="py-2.5 px-3">{{ t('player.season') }}</th>
            <th class="py-2.5 px-3">{{ t('player.club') }}</th>
            <th class="py-2.5 px-2 text-center">{{ t('player.appearances') }}</th>
            <th class="py-2.5 px-2 text-center">{{ t('player.goals') }}</th>
            <th class="py-2.5 px-2 text-center">{{ t('player.assists') }}</th>
            <th class="py-2.5 px-3 text-right">{{ t('player.avgRating') }}</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-outline-variant/30 text-on-surface font-data-mono">
          <tr
            v-for="(h, idx) in history"
            :key="h.seasonId || idx"
            class="hover:bg-surface-container transition-colors"
          >
            <td class="py-2.5 px-3 text-primary font-semibold">{{ h.seasonId }}</td>
            <td class="py-2.5 px-3 font-body-md text-on-surface flex items-center gap-1.5">
              <ClubCrest :club-id="h.clubId" :size="16" />
              <span class="truncate max-w-[150px]">{{ h.clubId }}</span>
            </td>
            <td class="py-2.5 px-2 text-center">{{ h.appearances }}</td>
            <td class="py-2.5 px-2 text-center text-primary font-bold">{{ h.goals }}</td>
            <td class="py-2.5 px-2 text-center text-secondary font-bold">{{ h.assists }}</td>
            <td class="py-2.5 px-3 text-right">
              <span
                class="px-2 py-0.5 rounded font-bold"
                :class="ratingBadgeClass(h.averageRating)"
              >
                {{ h.averageRating.toFixed(1) }}
              </span>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <div v-else class="p-6 text-center text-outline text-body-sm">
      {{ t('player.noHistory') }}
    </div>
  </div>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import type { PlayerHistoryEntry } from '@eleven/shared-types'
import ClubCrest from '@/components/app/ClubCrest.vue'

defineProps<{
  history: PlayerHistoryEntry[]
}>()

const { t } = useI18n()

function ratingBadgeClass(rating: number): string {
  if (rating >= 7.8) return 'bg-primary text-on-primary'
  if (rating >= 7.0) return 'bg-surface-container text-primary border border-primary/30'
  if (rating >= 6.5) return 'bg-surface-container text-secondary border border-secondary/30'
  return 'bg-surface-container text-outline'
}
</script>
