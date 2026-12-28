<template>
  <span class="whitespace-nowrap" :title="t('squad.appearances', { starts, bench })">
    {{ starts }} ({{ bench }})
  </span>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import type { PlayerTotals } from '@eleven/simulation-engine'

/** Matches in the starting eleven and, in brackets, the ones where he came on. */
const props = defineProps<{ totals: PlayerTotals }>()

const { t } = useI18n()

const bench = computed(() => props.totals.substituteAppearances)
const starts = computed(() => props.totals.appearances - bench.value)
</script>
