<template>
  <span class="px-2 py-0.5 rounded text-label-xs font-bold border" :class="CLASSES[forecast]">
    {{ t(`transfers.negotiation.forecast.${forecast}`) }}
  </span>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import type { FeeForecast } from '@eleven/simulation-engine'

const CLASSES = {
  accepted: 'bg-primary/20 text-primary border-primary/30',
  countered: 'bg-tertiary-container/20 text-tertiary-container border-tertiary-container/30',
  rejected: 'bg-error-container/20 text-error border-error/30',
} as const satisfies Record<FeeForecast, string>

/** What the other club should answer. */
defineProps<{ forecast: FeeForecast }>()

const { t } = useI18n()
</script>
