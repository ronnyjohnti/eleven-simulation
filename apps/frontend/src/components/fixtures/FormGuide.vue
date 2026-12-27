<template>
  <span class="inline-flex items-center gap-1">
    <span v-if="outcomes.length === 0" class="text-xs text-on-surface-variant">—</span>
    <span
      v-for="(outcome, index) in outcomes"
      :key="index"
      :title="t(`calendar.outcomes.${outcome}`)"
      class="w-5 h-5 rounded font-data-mono text-[10px] font-bold inline-flex items-center justify-center"
      :class="COLORS[outcome]"
    >
      {{ t(`calendar.outcomeInitials.${outcome}`) }}
    </span>
  </span>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import type { MatchOutcome } from '@/utils/fixtures'

defineProps<{ outcomes: MatchOutcome[] }>()

const { t } = useI18n()

const COLORS: Record<MatchOutcome, string> = {
  win: 'bg-primary text-on-primary',
  draw: 'bg-surface-container-highest text-on-surface',
  loss: 'bg-error text-on-error',
}
</script>
