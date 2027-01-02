<template>
  <span class="inline-flex items-center gap-1.5" :title="t('match.screen.condition')">
    <MeterBar class="flex-1 min-w-6 !h-1.5" :value="condition" :max="100" :level="level" />
    <span class="w-8 text-right font-data text-[11px] font-bold" :class="TEXT[level]">
      {{ Math.round(condition) }}%
    </span>
  </span>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import MeterBar from '@/components/app/MeterBar.vue'
import { conditionLevel } from '@/utils/condition'

const TEXT = { secure: 'text-primary', warning: 'text-tertiary-container', critical: 'text-error' }

/** How rested a player is, from 0 to 100. */
const props = defineProps<{ condition: number }>()
const { t } = useI18n()
const level = computed(() => conditionLevel(props.condition))
</script>
