<template>
  <div class="finances-view p-4">
    <h1 class="text-2xl font-bold mb-6">
      {{ t('finances.title') }}
    </h1>

    <div class="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
      <div class="card bg-white dark:bg-gray-800 p-6 rounded-lg shadow border-b-4 border-blue-500">
        <h3 class="text-sm font-medium text-gray-500 uppercase">
          {{ t('finances.balance') }}
        </h3>
        <p
          class="text-3xl font-bold mt-1"
          :class="financeStore.balance >= 0 ? 'text-green-600' : 'text-red-600'"
        >
          {{ formatCurrency(financeStore.balance) }}
        </p>
      </div>
      
      <div class="card bg-white dark:bg-gray-800 p-6 rounded-lg shadow border-b-4 border-purple-500">
        <h3 class="text-sm font-medium text-gray-500 uppercase">
          {{ t('finances.transferBudget') }}
        </h3>
        <p class="text-3xl font-bold mt-1">
          {{ formatCurrency(15000000) }}
        </p>
      </div>

      <div class="card bg-white dark:bg-gray-800 p-6 rounded-lg shadow border-b-4 border-orange-500">
        <h3 class="text-sm font-medium text-gray-500 uppercase">
          {{ t('finances.weeklyWage') }}
        </h3>
        <p class="text-3xl font-bold mt-1">
          {{ formatCurrency(financeStore.balance > 0 ? 450000 : 0) }}
        </p>
      </div>
    </div>

    <div class="grid grid-cols-1 lg:grid-cols-2 gap-8">
      <!-- Breakdown Chart (SVG) -->
      <div class="bg-white dark:bg-gray-800 p-6 rounded-lg shadow">
        <h3 class="text-lg font-bold mb-4">
          {{ t('finances.revenues') }} / {{ t('finances.expenses') }}
        </h3>
        <div class="h-64 flex items-end justify-around gap-4 px-4">
          <div
            v-for="(val, cat) in financeStore.monthlyBreakdown"
            :key="cat"
            class="flex flex-col items-center flex-1"
          >
            <div 
              class="w-full rounded-t"
              :class="val >= 0 ? 'bg-green-500' : 'bg-red-500'"
              :style="{ height: Math.min(100, (Math.abs(val) / 5000000) * 100) + '%' }"
            />
            <span class="text-xs mt-2 truncate w-full text-center">{{ cat }}</span>
          </div>
          <div
            v-if="Object.keys(financeStore.monthlyBreakdown).length === 0"
            class="flex-1 text-center text-gray-500 self-center"
          >
            Sem dados para exibir.
          </div>
        </div>
      </div>

      <!-- Recent Transactions -->
      <div class="bg-white dark:bg-gray-800 p-6 rounded-lg shadow">
        <h3 class="text-lg font-bold mb-4">
          Transações Recentes
        </h3>
        <div class="space-y-3">
          <div
            v-for="entry in financeStore.entries.slice().reverse().slice(0, 10)"
            :key="entry.id"
            class="flex justify-between items-center border-b dark:border-gray-700 pb-2 text-sm"
          >
            <div>
              <p class="font-medium">
                {{ entry.description }}
              </p>
              <p class="text-xs text-gray-500">
                {{ new Date(entry.date).toLocaleDateString() }}
              </p>
            </div>
            <span :class="entry.amount >= 0 ? 'text-green-600' : 'text-red-600'">
              {{ entry.amount >= 0 ? '+' : '' }}{{ formatCurrency(entry.amount) }}
            </span>
          </div>
          <div
            v-if="financeStore.entries.length === 0"
            class="text-center text-gray-500 py-8"
          >
            Nenhuma transação registrada.
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { onMounted } from 'vue'
import { useI18n } from 'vue-i18n'
import { useFinanceStore } from '@/stores/useFinanceStore'
import {useSaveStore} from "@/stores/useSaveStore";

const { t } = useI18n()
const financeStore = useFinanceStore()
const saveStore = useSaveStore()

onMounted(async () => {
  if (saveStore?.currentSave?.playerClubId) {
    await financeStore.loadFinances(saveStore.currentSave.playerClubId);
  }
})

function formatCurrency(value: number) {
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 }).format(value)
}
</script>
