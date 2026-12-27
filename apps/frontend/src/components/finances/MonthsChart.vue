<template>
  <div class="flex flex-col gap-3">
    <ul class="flex flex-wrap gap-4 text-xs text-on-surface">
      <li class="flex items-center gap-2">
        <span class="w-2.5 h-2.5 rounded-sm bg-secondary" />{{ t('finances.revenues') }}
      </li>
      <li class="flex items-center gap-2">
        <span class="w-2.5 h-2.5 rounded-sm bg-error" />{{ t('finances.expenses') }}
      </li>
    </ul>
    <div class="overflow-x-auto">
      <div class="flex min-w-max">
        <button
          v-for="item in months"
          :key="item.month"
          type="button"
          :aria-pressed="selected === item.month"
          :aria-label="`${label(item.month)}: ${t('finances.revenues')} ${formatMoney(item.income)}, ${t('finances.expenses')} ${formatMoney(item.expense)}`"
          class="flex-1 min-w-20 max-w-32 flex flex-col items-center px-1 py-2 rounded-lg cursor-pointer hover:bg-surface-container-high transition-colors"
          :class="{ 'bg-surface-container-high': selected === item.month }"
          @click="$emit('select', selected === item.month ? '' : item.month)"
        >
          <span class="h-20 w-full flex flex-col items-center justify-end">
            <span class="font-data-mono text-[10px] text-on-surface-variant">
              {{ formatMoney(item.income) }}
            </span>
            <span
              class="w-5 rounded-t bg-secondary"
              :style="{ height: `${(item.income / peak) * 64}px` }"
            />
          </span>
          <span class="w-full border-t border-outline" />
          <span class="h-20 w-full flex flex-col items-center">
            <span
              class="w-5 rounded-b bg-error"
              :style="{ height: `${(item.expense / peak) * 64}px` }"
            />
            <span class="font-data-mono text-[10px] text-on-surface-variant">
              {{ formatMoney(-item.expense) }}
            </span>
          </span>
          <span class="mt-1 text-[11px] text-on-surface">{{ label(item.month) }}</span>
          <strong class="font-data-mono text-xs text-on-surface">
            {{ formatSignedMoney(item.income - item.expense) }}
          </strong>
        </button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import type { MonthTotals } from '@/utils/finances'
import { formatMonthYear } from '@/utils/formatters'
import { formatMoney, formatSignedMoney } from '@/utils/money'

const props = defineProps<{ months: MonthTotals[]; selected: string }>()

defineEmits<{ select: [month: string] }>()

const { t, locale } = useI18n()

const peak = computed(() =>
  Math.max(1, ...props.months.flatMap((item) => [item.income, item.expense])),
)
const label = (month: string) => formatMonthYear(`${month}-01`, locale.value)
</script>
