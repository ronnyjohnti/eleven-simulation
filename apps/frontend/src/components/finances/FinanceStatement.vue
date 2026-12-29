<template>
  <p v-if="entries.length === 0" class="p-12 text-center text-sm text-on-surface-variant">
    {{ t('finances.statement.empty') }}
  </p>
  <div v-else class="flex flex-col gap-5">
    <SectionPanel :title="t('finances.statement.months')" icon="bar_chart">
      <MonthsChart :months="months" :selected="month" @select="selectMonth" />
      <p class="text-xs text-on-surface-variant">{{ t('finances.statement.monthsHint') }}</p>
    </SectionPanel>

    <div class="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
      <SectionPanel :title="t('finances.statement.byCategory')" icon="category">
        <template #action>
          <span class="text-xs text-on-surface-variant">{{ periodLabel }}</span>
        </template>
        <CategoryBars
          :lines="categoryTotals(periodEntries)"
          :total-label="t('finances.statement.result')"
        />
      </SectionPanel>

      <SectionPanel :title="t('finances.transactions')" icon="receipt_long">
        <template #action>
          <select
            v-model="category"
            :aria-label="t('finances.statement.selectCategory')"
            class="px-3 py-1.5 rounded-lg bg-surface-container-high border border-outline-variant/30 text-on-surface text-xs"
          >
            <option value="">{{ t('finances.statement.allCategories') }}</option>
            <option v-for="code in categories" :key="code" :value="code">
              {{ financeCategoryLabel(code) }}
            </option>
          </select>
        </template>
        <ul class="flex flex-col">
          <li
            v-for="entry in visible.slice(0, limit)"
            :key="entry.id"
            class="flex items-center justify-between gap-3 py-2 border-b border-outline-variant/10 last:border-b-0 text-sm text-on-surface"
          >
            <span class="flex flex-col min-w-0">
              <span class="truncate">{{ financeDescription(entry) }}</span>
              <span class="text-[11px] text-on-surface-variant">
                {{ formatGameDate(entry.date) }}
                <template v-if="!movesCash(entry)">
                  • {{ t('finances.statement.addedToDebt') }}
                </template>
              </span>
            </span>
            <strong class="font-data-mono whitespace-nowrap">
              {{ formatSignedMoney(entry.amount) }}
            </strong>
          </li>
        </ul>
        <button
          v-if="visible.length > limit"
          type="button"
          class="self-center text-xs text-secondary hover:underline cursor-pointer"
          @click="limit += PAGE"
        >
          {{ t('competitions.stats.showMore') }}
        </button>
      </SectionPanel>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useScreenState } from '@/composables/useScreenState'
import SectionPanel from '@/components/app/SectionPanel.vue'
import CategoryBars from './CategoryBars.vue'
import MonthsChart from './MonthsChart.vue'
import {
  categoryTotals,
  monthlyTotals,
  monthOf,
  movesCash,
  type LedgerEntry,
} from '@/utils/finances'
import { formatMonthYear } from '@/utils/formatters'
import {
  financeCategoryCode,
  financeCategoryLabel,
  financeDescription,
  formatGameDate,
} from '@/utils/gameText'
import { formatSignedMoney } from '@/utils/money'

const PAGE = 10

/** In date order. */
const props = defineProps<{ entries: LedgerEntry[] }>()

const { t, locale } = useI18n()

const month = useScreenState('finances.month', () => '')
const category = useScreenState('finances.category', () => '')
const limit = ref(PAGE)

const months = computed(() => monthlyTotals(props.entries))
const periodEntries = computed(() =>
  props.entries.filter((entry) => !month.value || monthOf(entry) === month.value),
)
const categories = computed(() => [
  ...new Set(periodEntries.value.map((entry) => financeCategoryCode(entry.category))),
])
const visible = computed(() =>
  periodEntries.value
    .filter((entry) => !category.value || financeCategoryCode(entry.category) === category.value)
    .reverse(),
)
const periodLabel = computed(() =>
  month.value
    ? formatMonthYear(`${month.value}-01`, locale.value)
    : t('finances.statement.wholePeriod'),
)

function selectMonth(value: string) {
  month.value = value
  category.value = ''
  limit.value = PAGE
}
</script>
