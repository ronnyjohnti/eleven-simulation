<template>
  <div class="flex flex-col gap-6">
    <EditorBlock :title="t('patchEditor.clubTabs.finances')">
      <div class="fields">
        <label class="field">
          {{ t('patchEditor.finances.balance') }}
          <!-- The balance may be negative -->
          <input
            :value="Math.round(fromEuros(club.finances.balance, currency))"
            type="number"
            step="100000"
            @change="setBalance"
          />
          <span class="hint">{{ formatMoney(club.finances.balance, currency) }}</span>
        </label>
        <EditorMoney
          v-model="own.finances.transferBudget"
          :label="t('patchEditor.finances.transferBudget')"
          :currency="currency"
          :hint="formatMoney(club.finances.transferBudget, currency)"
        />
        <div class="field">
          {{ t('patchEditor.finances.wages') }}
          <strong class="py-1.5 text-base text-on-surface">
            {{ formatMoney(toMonthlyWage(wages), currency) }}
          </strong>
          <span class="hint">{{ t('patchEditor.finances.wagesHint') }}</span>
        </div>
      </div>
    </EditorBlock>
    <EditorBlock :title="t('finances.categories.debt')">
      <div
        v-for="(debt, index) in own.finances.debts"
        :key="index"
        class="flex flex-wrap items-end gap-3 p-3 rounded-xl bg-surface-container-low"
      >
        <label class="field flex-1 min-w-44">
          {{ t('patchEditor.finances.creditor') }}
          <input v-model="debt.creditorName" type="text" />
        </label>
        <EditorMoney
          v-model="debt.amount"
          class="w-44"
          :label="t('patchEditor.finances.amount')"
          :currency="currency"
        />
        <EditorNumber
          v-model="debt.interestRate"
          class="w-32"
          :label="t('patchEditor.finances.interest')"
          :max="100"
          required
        />
        <EditorDate v-model="debt.dueDate" class="w-40" :label="t('patchEditor.finances.dueDate')" />
        <RowButton
          icon="close"
          tone="danger"
          :aria-label="t('patchEditor.finances.removeDebt')"
          @click="removeDebt(index)"
        />
      </div>
      <div>
        <RowButton icon="add" @click="addDebt">{{ t('patchEditor.finances.addDebt') }}</RowButton>
      </div>
    </EditorBlock>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { currencyOfCountry } from '@eleven/simulation-engine'
import RowButton from '@/components/app/RowButton.vue'
import { usePatchEditorContext, type EditorClub } from '@/composables/usePatchEditor'
import { toMonthlyWage } from '@/utils/gameText'
import { formatMoney, fromEuros, toEuros } from '@/utils/money'
import EditorBlock from './EditorBlock.vue'
import EditorDate from './EditorDate.vue'
import EditorMoney from './EditorMoney.vue'
import EditorNumber from './EditorNumber.vue'

const DEBT_YEARS = 10

const props = defineProps<{ club: EditorClub }>()

const { t } = useI18n()
const { players, startDate, touch } = usePatchEditorContext()

const own = computed(() => props.club)
const currency = computed(() => currencyOfCountry(props.club.countryCode))
const wages = computed(() =>
  players.value.reduce(
    (sum, { clubId, salary }) => sum + (clubId === props.club.id ? salary : 0),
    0,
  ),
)

function setBalance(event: Event) {
  const amount = Number((event.target as HTMLInputElement).value) || 0
  own.value.finances.balance = Math.round(toEuros(amount, currency.value))
}

function addDebt() {
  const year = new Date(startDate.value).getUTCFullYear() + DEBT_YEARS
  own.value.finances.debts.push({
    creditorName: t('patchEditor.finances.newCreditor'),
    amount: 1_000_000,
    interestRate: 5,
    dueDate: `${year}-12-31`,
  })
  touch()
}

function removeDebt(index: number) {
  own.value.finances.debts.splice(index, 1)
  touch()
}
</script>

<style scoped src="./editor-fields.css"></style>
