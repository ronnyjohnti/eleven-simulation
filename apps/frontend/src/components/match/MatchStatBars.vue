<template>
  <div class="flex flex-col gap-1.5">
    <div
      v-for="stat in stats"
      :key="stat.key"
      class="grid items-center gap-x-2 text-xs"
      :class="
        compact
          ? 'grid-cols-[4.75rem_1fr_4.75rem]'
          : 'grid-cols-[5rem_1fr_minmax(5.5rem,auto)_1fr_5rem]'
      "
    >
      <span class="font-data font-bold text-on-surface whitespace-nowrap" :class="{ 'text-right': !compact }">
        {{ stat.homeDisplay }}
      </span>
      <div v-if="!compact" class="h-1.5 rounded-full bg-surface-container-highest flex justify-end overflow-hidden">
        <div class="h-full rounded-full bg-tertiary-container" :style="{ width: `${stat.barHomePct}%` }" />
      </div>
      <span class="text-[11px] text-on-surface-variant text-center whitespace-nowrap">{{ stat.label }}</span>
      <div v-if="!compact" class="h-1.5 rounded-full bg-surface-container-highest overflow-hidden">
        <div class="h-full rounded-full bg-primary" :style="{ width: `${stat.barAwayPct}%` }" />
      </div>
      <span class="font-data font-bold text-primary whitespace-nowrap" :class="{ 'text-right': compact }">
        {{ stat.awayDisplay }}
      </span>
      <div v-if="compact" class="col-span-3 flex gap-0.5 h-1 mt-0.5">
        <div class="h-full rounded-full bg-tertiary-container" :style="{ width: `${stat.barHomePct}%` }" />
        <div class="h-full rounded-full bg-primary flex-1" />
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { MatchStatRow } from '@/utils/matchStats'

/** Compact: one bar shared by both teams, for a narrow column. */
defineProps<{ stats: MatchStatRow[]; compact?: boolean }>()
</script>
