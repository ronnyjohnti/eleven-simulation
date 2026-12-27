<template>
  <dl class="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2 text-xs">
    <div v-for="row in rows" :key="row.key" class="flex items-center gap-2">
      <dt class="w-20 shrink-0 text-on-surface-variant">{{ row.label }}</dt>
      <dd class="flex flex-1 items-center gap-2 min-w-0">
        <MeterBar class="flex-1" :value="row.value" :max="99" />
        <span class="w-6 text-right font-data-mono font-semibold text-on-surface">
          {{ row.value }}
        </span>
      </dd>
    </div>
  </dl>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import type { PlayerAttributes } from '@eleven/shared-types'
import MeterBar from './MeterBar.vue'

const props = defineProps<{ attributes: Partial<PlayerAttributes> }>()

const { t } = useI18n()

const rows = computed(() =>
  Object.entries(props.attributes).map(([key, value]) => ({
    key,
    label: t(`tacticsView.attributes.${key}`),
    value: Math.round(value),
  })),
)
</script>
