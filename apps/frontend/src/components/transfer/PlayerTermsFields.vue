<template>
  <div class="grid grid-cols-[repeat(auto-fit,minmax(min(100%,18rem),1fr))] gap-4 items-start">
    <label class="flex flex-col min-w-0 gap-1.5 text-xs text-on-surface-variant">
      {{ t('transfers.salary') }} ({{ t('player.monthly') }})
      <MoneyInput v-model="wage" required :class="FIELD" />
      <span class="text-[11px]">{{ wageHint }}</span>
    </label>
    <ContractEndField v-model="terms.contractUntil" :start="start" />
    <div class="col-span-full flex flex-col gap-2 p-3 rounded-lg bg-surface-container-high/50">
      <label class="flex items-center gap-2 text-sm text-on-surface cursor-pointer">
        <input v-model="hasClause" type="checkbox" class="accent-primary" />
        {{ t('player.clauseRelease') }}
      </label>
      <template v-if="terms.releaseClause !== undefined">
        <MoneyInput
          v-model="terms.releaseClause"
          :aria-label="t('player.clauseRelease')"
          :class="FIELD"
        />
        <span class="text-[11px] text-on-surface-variant">{{ clauseEffect }}</span>
      </template>
      <span class="text-[11px] text-on-surface-variant">
        {{ t('transfers.playerTerms.clauseHint') }}
      </span>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import type { Player } from '@eleven/shared-types'
import { clauseWageFactor } from '@eleven/simulation-engine'
import MoneyInput from '@/components/app/MoneyInput.vue'
import { formatEffect } from '@/utils/formatters'
import { toMonthlyWage, toWeeklyWage } from '@/utils/gameText'
import type { ContractTerms } from '@/utils/transferTerms'
import ContractEndField from './ContractEndField.vue'

const FIELD =
  'w-full min-w-0 bg-surface-container-high border border-outline-variant/40 rounded-lg px-3 py-2 text-sm text-on-surface font-data-mono focus:border-primary focus:outline-none'
/** What a player accepts without asking for a better wage. */
const USUAL_CLAUSE_RATIO = 2

/** Wage, end and release clause of a contract, in a signing or in a renewal. */
const props = defineProps<{ player: Player; start: string; wageHint: string }>()
const terms = defineModel<ContractTerms>({ required: true })

const { t, locale } = useI18n()

/** Apart from the weekly one, whose rounding would change what is being typed. */
const wage = ref(toMonthlyWage(terms.value.salary))
watch(wage, (value) => (terms.value.salary = toWeeklyWage(value)))
const hasClause = computed({
  get: () => terms.value.releaseClause !== undefined,
  set: (wanted) => {
    if (wanted) terms.value.releaseClause = Math.max(1, props.player.value * USUAL_CLAUSE_RATIO)
    else delete terms.value.releaseClause
  },
})
const clauseEffect = computed(() => {
  const factor = clauseWageFactor(props.player, terms.value.releaseClause)
  return factor === 1
    ? t('transfers.playerTerms.clauseNeutral')
    : t('transfers.playerTerms.clauseEffect', { change: formatEffect(factor, locale.value) })
})
</script>
