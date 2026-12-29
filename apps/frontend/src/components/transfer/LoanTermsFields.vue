<template>
  <div class="flex flex-col gap-4">
    <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
      <label v-if="!counter" :class="BOX">
        <span class="text-label-xs uppercase text-outline">
          {{ t(extendsFrom ? 'transfers.loanTerms.extension' : 'transfers.loanDuration') }}
        </span>
        <select v-model.number="terms.months" :class="FIELD">
          <option v-for="months in MONTHS" :key="months" :value="months">
            {{ t('transfers.monthsCount', { count: months }) }}
          </option>
        </select>
        <span class="text-[11px] text-outline">
          {{ t('transfers.loanTerms.until', { date: formatGameDate(endDate) }) }}
        </span>
      </label>
      <label :class="BOX">
        <span class="text-label-xs uppercase text-outline">
          {{ t(counter ? 'inbox.financialBreakdown.salaryShare' : 'transfers.loanTerms.share') }}
        </span>
        <select v-model.number="terms.salaryShare" :class="FIELD">
          <option v-for="share in shares" :key="share" :value="share">
            {{ Math.round(share * 100) }}%
          </option>
        </select>
        <span class="text-[11px] text-outline">
          {{ formatMonthlyWage(player.salary * terms.salaryShare, wageCurrency) }}
        </span>
      </label>
    </div>

    <fieldset :class="BOX">
      <legend class="sr-only">{{ t('transfers.loanTerms.purchase') }}</legend>
      <div class="flex flex-wrap items-center justify-between gap-2">
        <span class="text-label-xs uppercase text-outline" aria-hidden="true">
          {{ t('transfers.loanTerms.purchase') }}
        </span>
        <div class="flex items-center gap-1.5">
          <button
            v-for="kind in KINDS"
            :key="kind"
            type="button"
            class="px-2.5 py-1 rounded text-xs font-bold transition-all cursor-pointer"
            :class="
              kind === (terms.purchase?.type ?? 'none')
                ? 'bg-secondary text-on-secondary shadow-sm'
                : 'bg-surface-container-high text-on-surface-variant hover:text-on-surface'
            "
            :aria-pressed="kind === (terms.purchase?.type ?? 'none')"
            @click="choose(kind)"
          >
            {{ t(`transfers.loanTerms.kinds.${kind}`) }}
          </button>
        </div>
      </div>
      <template v-if="terms.purchase">
        <MoneyInput
          v-model="terms.purchase.fee"
          :aria-label="t('transfers.loanTerms.price')"
          :currency="currency"
          :class="[FIELD, 'w-full']"
        />
        <span class="text-[11px] text-outline">
          {{ t(`transfers.loanTerms.hints.${terms.purchase.type}`, { count: LOAN_PURCHASE_YEARS }) }}
        </span>
      </template>
    </fieldset>

    <label
      v-if="!counter"
      class="flex items-start gap-2 p-3 rounded-lg bg-surface-container border border-outline-variant cursor-pointer text-xs text-on-surface"
    >
      <input
        type="checkbox"
        class="accent-primary mt-0.5"
        :checked="terms.noEarlyReturn || isObligation"
        :disabled="isObligation"
        @change="terms.noEarlyReturn = !terms.noEarlyReturn"
      />
      <span class="flex flex-col gap-0.5">
        <strong>{{ t('transfers.loanTerms.noEarlyReturn') }}</strong>
        <span class="text-on-surface-variant">
          {{
            t(
              isObligation
                ? 'transfers.loanTerms.returnWithObligation'
                : 'transfers.loanTerms.noEarlyReturnHint',
            )
          }}
        </span>
      </span>
    </label>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import type { CurrencyCode, Player } from '@eleven/shared-types'
import { LOAN_PURCHASE_YEARS, addCareerMonths, ownerIdOf } from '@eleven/simulation-engine'
import MoneyInput from '@/components/app/MoneyInput.vue'
import { formatGameDate, formatMonthlyWage } from '@/utils/gameText'
import { currencyOfClub } from '@/utils/money'
import type { LoanTerms } from '@/utils/transferTerms'

const MONTHS = [6, 12]
const SHARES = [0, 0.25, 0.5, 0.75, 1]
const KINDS = ['none', 'option', 'obligation'] as const
const BOX =
  'p-3 rounded-lg bg-surface-container border border-outline-variant flex flex-col gap-1.5'
const FIELD =
  'bg-surface-container-highest border border-outline-variant rounded px-2.5 py-1.5 text-body-sm font-data-mono text-on-surface'

const props = defineProps<{
  player: Player
  currency: CurrencyCode
  currentDate: string
  /** End of the loan in progress, when it is being extended. */
  extendsFrom?: string | undefined
  /** The manager answers who wants to borrow his player. */
  counter?: boolean
}>()
const terms = defineModel<LoanTerms>({ required: true })

const { t } = useI18n()

const wageCurrency = computed(() => currencyOfClub(ownerIdOf(props.player)))
const isObligation = computed(() => terms.value.purchase?.type === 'obligation')
const endDate = computed(() =>
  addCareerMonths(props.extendsFrom ?? props.currentDate, terms.value.months),
)
/** An offer may bring a share that is not in the list. */
const shares = computed(() =>
  [...new Set([...SHARES, terms.value.salaryShare])].sort((a, b) => a - b),
)

function choose(kind: (typeof KINDS)[number]) {
  const next = { ...terms.value }
  delete next.purchase
  terms.value =
    kind === 'none'
      ? next
      : { ...next, purchase: { type: kind, fee: terms.value.purchase?.fee ?? props.player.value } }
}
</script>
