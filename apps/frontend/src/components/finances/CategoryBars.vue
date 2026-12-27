<template>
  <p v-if="lines.length === 0" class="py-4 text-center text-xs text-on-surface-variant">
    {{ t('finances.statement.empty') }}
  </p>
  <div v-else class="flex flex-col gap-3">
    <div v-for="line in lines" :key="line.category" class="flex flex-col gap-1">
      <div class="flex items-baseline justify-between gap-3 text-sm text-on-surface">
        <span class="truncate">{{ financeCategoryLabel(line.category) }}</span>
        <span class="font-data-mono font-semibold whitespace-nowrap">
          {{ formatSignedMoney(line.amount) }}
        </span>
      </div>
      <div class="h-2">
        <div
          class="h-full rounded-r min-w-0.5"
          :class="line.amount >= 0 ? 'bg-secondary' : 'bg-error'"
          :style="{ width: `${(Math.abs(line.amount) / peak) * 100}%` }"
        />
      </div>
    </div>
    <div
      class="flex items-baseline justify-between gap-3 pt-3 border-t border-outline-variant/30 text-sm text-on-surface font-bold"
    >
      <span>{{ totalLabel }}</span>
      <span class="font-data-mono">{{ formatSignedMoney(total) }}</span>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import type { CategoryAmount } from '@/utils/finances'
import { financeCategoryLabel } from '@/utils/gameText'
import { formatSignedMoney } from '@/utils/money'

const props = defineProps<{ lines: CategoryAmount[]; totalLabel: string }>()

const { t } = useI18n()

const peak = computed(() => Math.max(1, ...props.lines.map((line) => Math.abs(line.amount))))
const total = computed(() => props.lines.reduce((sum, line) => sum + line.amount, 0))
</script>
