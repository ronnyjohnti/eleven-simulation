<template>
  <span
    v-if="suspension > 0 || atRisk"
    class="px-1.5 py-0.2 rounded font-label-xs text-[9px] uppercase tracking-wider font-bold shrink-0"
    :class="
      suspension > 0
        ? 'bg-error-container text-error'
        : 'bg-tertiary-container/20 text-tertiary-container'
    "
  >
    {{
      suspension > 0 ? t('squad.statusBadges.suspended') : t('squad.statusBadges.oneYellowFromBan')
    }}
  </span>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n'

defineProps<{
  suspension: number
  atRisk: boolean
}>()

const { t } = useI18n()
</script>
