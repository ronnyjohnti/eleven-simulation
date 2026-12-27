<template>
  <fieldset
    class="p-3 rounded-lg bg-surface-container border border-outline-variant flex flex-col gap-3"
  >
    <legend class="sr-only">{{ t('transfers.clauses.title') }}</legend>
    <span class="text-label-xs uppercase text-outline" aria-hidden="true">
      {{ t('transfers.clauses.title') }}
    </span>
    <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
      <label
        v-for="item in options"
        :key="item.id"
        class="flex items-center gap-2 p-2 rounded bg-surface-container-high cursor-pointer text-xs"
      >
        <input
          type="checkbox"
          class="accent-primary"
          :checked="bonuses[item.id] ?? false"
          @change="toggle(item.id)"
        />
        {{ item.label }}
      </label>
    </div>
    <div
      class="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-outline-variant/40"
    >
      <span class="text-xs text-on-surface">{{ t('transfers.sellOnClause') }}:</span>
      <div class="flex items-center gap-1.5">
        <button
          v-for="percent in SELL_ON_OPTIONS"
          :key="percent"
          type="button"
          class="px-2.5 py-1 rounded text-xs font-data-mono font-bold transition-all cursor-pointer"
          :class="
            sellOn === percent
              ? 'bg-secondary text-on-secondary shadow-sm'
              : 'bg-surface-container-high text-on-surface-variant hover:text-on-surface'
          "
          :aria-pressed="sellOn === percent"
          @click="sellOn = percent"
        >
          {{ percent }}%
        </button>
      </div>
    </div>
    <p class="text-xs text-on-surface-variant">{{ t('transfers.clauses.hint') }}</p>
  </fieldset>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import type { CurrencyCode, TransferBonuses, TransferBonusId } from '@eleven/shared-types'
import { BONUS_GOALS, TRANSFER_BONUSES } from '@eleven/simulation-engine'
import { formatMoney } from '@/utils/money'

const SELL_ON_OPTIONS = [0, 10, 15, 20, 25]

const props = defineProps<{ currency?: CurrencyCode }>()
const bonuses = defineModel<TransferBonuses>('bonuses', { required: true })
const sellOn = defineModel<number>('sellOn', { required: true })

const { t } = useI18n()

const options = computed<{ id: TransferBonusId; label: string }[]>(() => [
  {
    id: 'championsLeague',
    label: t('transfers.negotiation.bonusContinental', {
      value: formatMoney(TRANSFER_BONUSES.championsLeague, props.currency),
    }),
  },
  {
    id: 'goals15',
    label: t('transfers.negotiation.bonusGoals', {
      value: formatMoney(TRANSFER_BONUSES.goals15, props.currency),
      goals: BONUS_GOALS,
    }),
  },
])

function toggle(id: TransferBonusId) {
  bonuses.value = { ...bonuses.value, [id]: !bonuses.value[id] }
}
</script>
