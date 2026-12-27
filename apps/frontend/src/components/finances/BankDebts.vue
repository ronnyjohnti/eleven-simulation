<template>
  <div class="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
    <SectionPanel :title="t('finances.debts.title')" icon="account_balance">
      <p v-if="debts.length === 0" class="py-4 text-center text-xs text-on-surface-variant">
        {{ t('finances.debts.none') }}
      </p>
      <article
        v-for="(debt, index) in debts"
        :key="index"
        class="flex flex-col gap-2 p-3 rounded-lg bg-surface-container"
      >
        <header class="flex items-baseline justify-between gap-3 text-sm text-on-surface">
          <strong>{{ debt.creditorName }}</strong>
          <strong class="font-data-mono">{{ formatMoney(debt.amount) }}</strong>
        </header>
        <p class="text-xs text-on-surface-variant">
          {{
            t('finances.debts.terms', {
              rate: n(debt.interestRate),
              date: formatGameDate(debt.dueDate),
              value: formatMoney(weeklyAmortization(debt, date) + weeklyInterest(debt)),
            })
          }}
        </p>
        <div class="flex flex-wrap gap-2">
          <BaseButton
            v-for="{ share, amount } in payments(debt.amount)"
            :key="share"
            variant="ghost"
            :disabled="busy || balance < amount"
            @click="$emit('pay', index, amount)"
          >
            {{
              t(share === 1 ? 'finances.debts.payAll' : 'finances.debts.payPart', {
                value: formatMoney(amount),
              })
            }}
          </BaseButton>
        </div>
      </article>
    </SectionPanel>

    <SectionPanel :title="t('finances.debts.loan')" icon="payments">
      <p class="text-xs text-on-surface-variant">
        {{ t('finances.debts.loanHint', { value: formatMoney(limit) }) }}
      </p>
      <form v-if="limit > 0" class="flex flex-col gap-3" @submit.prevent="request">
        <label class="flex flex-col gap-1.5 text-xs text-on-surface-variant">
          {{ t('finances.debts.amount') }}
          <MoneyInput v-model="amount" required :class="FIELD" />
        </label>
        <label class="flex flex-col gap-1.5 text-xs text-on-surface-variant">
          {{ t('finances.debts.term') }}
          <select v-model.number="months" :class="FIELD">
            <option v-for="option in LOAN_MONTHS" :key="option" :value="option">
              {{ t('finances.debts.months', { count: option }) }}
            </option>
          </select>
        </label>
        <BaseButton type="submit" :disabled="busy || amount <= 0 || amount > limit">
          {{ t('finances.debts.borrow') }}
        </BaseButton>
      </form>
    </SectionPanel>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import type { Club } from '@eleven/shared-types'
import {
  LOAN_MONTHS,
  loanLimit,
  weeklyAmortization,
  weeklyInterest,
} from '@eleven/simulation-engine'
import BaseButton from '@/components/base/BaseButton.vue'
import MoneyInput from '@/components/app/MoneyInput.vue'
import SectionPanel from '@/components/app/SectionPanel.vue'
import { formatGameDate } from '@/utils/gameText'
import { formatMoney } from '@/utils/money'

const FIELD =
  'w-full bg-surface-container border border-outline-variant rounded-lg px-3 py-2 text-sm text-on-surface focus:outline-none focus:border-primary'
const EARLY_SHARES = [0.1, 1]

const props = defineProps<{ club: Club; weeklyIncome: number; date: string; busy: boolean }>()

const emit = defineEmits<{
  pay: [index: number, amount: number]
  borrow: [amount: number, months: number]
}>()

const { t, n } = useI18n()

const debts = computed(() => props.club.finances.debts)
const balance = computed(() => props.club.finances.balance)
const limit = computed(() => loanLimit(props.club, props.weeklyIncome))
const amount = ref(Math.round(limit.value / 2))
const months = ref<number>(LOAN_MONTHS[1])

const payments = (debt: number) =>
  EARLY_SHARES.map((share) => ({ share, amount: Math.ceil(debt * share) }))

function request() {
  emit('borrow', amount.value, months.value)
}
</script>
