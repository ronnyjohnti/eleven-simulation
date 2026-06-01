<template>
  <div class="transfers-view p-4">
    <header class="flex justify-between items-center mb-6">
      <h1 class="text-2xl font-bold">
        {{ t('transfers.title') }}
      </h1>
      <div class="tabs flex gap-2">
        <button 
          v-for="tab in tabs" 
          :key="tab.id"
          class="px-4 py-2 rounded"
          :class="currentTab === tab.id ? 'bg-blue-600 text-white' : 'bg-gray-200 dark:bg-gray-700'"
          @click="currentTab = tab.id"
        >
          {{ t(`transfers.tabs.${tab.id}`) }}
        </button>
      </div>
    </header>

    <!-- Market Tab -->
    <div
      v-if="currentTab === 'market'"
      class="market-section"
    >
      <div class="filters mb-4 flex gap-4">
        <input 
          v-model="searchQuery" 
          type="text" 
          :placeholder="t('common.search')"
          class="flex-1 p-2 border rounded dark:bg-gray-800 dark:border-gray-700"
        >
      </div>

      <div class="overflow-x-auto bg-white dark:bg-gray-800 rounded shadow">
        <table class="w-full text-left">
          <thead class="bg-gray-50 dark:bg-gray-900 border-b dark:border-gray-700">
            <tr>
              <th class="p-3">
                {{ t('squad.columns.name') }}
              </th>
              <th class="p-3">
                {{ t('squad.columns.position') }}
              </th>
              <th class="p-3">
                {{ t('squad.columns.age') }}
              </th>
              <th class="p-3">
                {{ t('squad.columns.value') }}
              </th>
              <th class="p-3" />
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="player in filteredPlayers"
              :key="player.id"
              class="border-b dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-700"
            >
              <td class="p-3">
                {{ player.name }}
              </td>
              <td class="p-3">
                <span
                  v-for="p in player.positions"
                  :key="p.code"
                  class="mr-1 text-xs bg-gray-200 dark:bg-gray-600 px-1 rounded"
                >
                  {{ p.code }}
                </span>
              </td>
              <td class="p-3">
                {{ player.age }}
              </td>
              <td class="p-3">
                {{ formatCurrency(player.value) }}
              </td>
              <td class="p-3 text-right">
                <button 
                  class="bg-blue-600 text-white px-3 py-1 rounded text-sm"
                  @click="openOfferModal(player)"
                >
                  {{ t('transfers.makeOffer') }}
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <!-- Offers Tab -->
    <div
      v-else-if="currentTab === 'incoming' || currentTab === 'outgoing'"
      class="offers-section"
    >
      <div
        v-if="filteredOffers.length === 0"
        class="p-8 text-center text-gray-500"
      >
        {{ t('common.empty') }}
      </div>
      <div
        v-else
        class="grid gap-4"
      >
        <div
          v-for="offer in filteredOffers"
          :key="offer.id"
          class="bg-white dark:bg-gray-800 p-4 rounded shadow border-l-4"
          :class="statusColor(offer.status)"
        >
          <div class="flex justify-between items-start">
            <div>
              <h3 class="font-bold">
                {{ getPlayerName(offer.playerId) }}
              </h3>
              <p class="text-sm text-gray-500">
                {{ offer.type === 'loan' ? t('transfers.types.loan') : t('transfers.types.buy') }}
              </p>
              <p class="mt-2">
                <strong>{{ t('transfers.offerAmount') }}:</strong> {{ formatCurrency(offer.fee) }}
              </p>
              <p><strong>{{ t('transfers.salary') }}:</strong> {{ formatCurrency(offer.salary) }}/wk</p>
            </div>
            <div class="text-right">
              <span class="text-xs uppercase font-bold px-2 py-1 rounded bg-gray-100 dark:bg-gray-700">
                {{ t(`transfers.status.${offer.status}`) }}
              </span>
              <div
                v-if="currentTab === 'incoming' && offer.status === 'pending'"
                class="mt-4 flex gap-2"
              >
                <button
                  class="bg-green-600 text-white px-3 py-1 rounded text-sm"
                  @click="handleOffer(offer.id, 'accept')"
                >
                  {{ t('transfers.accept') }}
                </button>
                <button
                  class="bg-red-600 text-white px-3 py-1 rounded text-sm"
                  @click="handleOffer(offer.id, 'reject')"
                >
                  {{ t('transfers.reject') }}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- History Tab -->
    <div
      v-else-if="currentTab === 'history'"
      class="history-section"
    >
      <div
        v-if="transferStore.history.length === 0"
        class="p-8 text-center text-gray-500"
      >
        {{ t('common.empty') }}
      </div>
      <div
        v-else
        class="bg-white dark:bg-gray-800 rounded shadow overflow-hidden"
      >
        <table class="w-full text-left">
          <thead class="bg-gray-50 dark:bg-gray-900 border-b dark:border-gray-700">
            <tr>
              <th class="p-3">
                Data
              </th>
              <th class="p-3">
                Jogador
              </th>
              <th class="p-3">
                De
              </th>
              <th class="p-3">
                Para
              </th>
              <th class="p-3">
                Valor
              </th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="record in transferStore.history"
              :key="record.id"
              class="border-b dark:border-gray-700"
            >
              <td class="p-3 text-sm">
                {{ new Date(record.date).toLocaleDateString() }}
              </td>
              <td class="p-3">
                {{ getPlayerName(record.playerId) }}
              </td>
              <td class="p-3">
                {{ getClubName(record.fromClubId) }}
              </td>
              <td class="p-3">
                {{ getClubName(record.toClubId) }}
              </td>
              <td class="p-3 font-mono">
                {{ formatCurrency(record.fee) }}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <!-- Offer Modal -->
    <div
      v-if="selectedPlayer"
      class="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50"
    >
      <div class="bg-white dark:bg-gray-800 rounded-lg shadow-xl w-full max-w-md overflow-hidden">
        <div class="p-4 border-b dark:border-gray-700 flex justify-between">
          <h2 class="text-xl font-bold">
            {{ t('transfers.makeOffer') }}
          </h2>
          <button @click="selectedPlayer = null">
            ✕
          </button>
        </div>
        <div class="p-6">
          <div class="mb-4">
            <h3 class="text-lg font-bold">
              {{ selectedPlayer.name }}
            </h3>
            <p class="text-sm text-gray-500">
              {{ t('transfers.marketValue', { value: formatCurrency(selectedPlayer.value) }) }}
            </p>
          </div>

          <div class="space-y-4">
            <div>
              <label class="block text-sm font-medium mb-1">{{ t('transfers.offerAmount') }}</label>
              <input
                v-model="offerForm.fee"
                type="number"
                class="w-full p-2 border rounded dark:bg-gray-700 dark:border-gray-600"
              >
            </div>
            <div>
              <label class="block text-sm font-medium mb-1">{{ t('transfers.salary') }}</label>
              <input
                v-model="offerForm.salary"
                type="number"
                class="w-full p-2 border rounded dark:bg-gray-700 dark:border-gray-600"
              >
            </div>
          </div>

          <div class="mt-8 flex gap-3">
            <button
              class="flex-1 px-4 py-2 border rounded hover:bg-gray-50 dark:hover:bg-gray-700"
              @click="selectedPlayer = null"
            >
              {{ t('common.cancel') }}
            </button>
            <button
              class="flex-1 px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700"
              @click="submitOffer"
            >
              {{ t('common.confirm') }}
            </button>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted, computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useTransferStore } from '@/stores/useTransferStore'
import { useAppStore } from '@/stores/useAppStore'
import type { Player, Club, TransferOffer } from '@eleven/shared-types'
import playersRepo from "@/db/repositories/playersRepo";
import clubsRepo from "@/db/repositories/clubsRepo";
import {useSaveStore} from "@/stores/useSaveStore";

const { t } = useI18n()
const transferStore = useTransferStore()
const appStore = useAppStore()
const saveStore = useSaveStore()

const tabs = [
  { id: 'market', label: 'Mercado' },
  { id: 'incoming', label: 'Recebidas' },
  { id: 'outgoing', label: 'Enviadas' },
  { id: 'history', label: 'Histórico' },
]
const currentTab = ref('market')
const searchQuery = ref('')
const allPlayers = ref<Player[]>([])
const allClubs = ref<Club[]>([])

const selectedPlayer = ref<Player | null>(null)
const offerForm = ref({
  fee: 0,
  salary: 0,
})

onMounted(async () => {
  if (saveStore?.currentSave?.playerClubId) {
    await transferStore.loadTransferData(saveStore.currentSave.playerClubId)
  }

  allPlayers.value = await playersRepo.getAll()
  allClubs.value = await clubsRepo.getAll()
})

const filteredPlayers = computed(() => {
  if (!searchQuery.value) return allPlayers.value.slice(0, 50)
  const query = searchQuery.value.toLowerCase()
  return allPlayers.value.filter(p => p.name.toLowerCase().includes(query)).slice(0, 50)
})

const filteredOffers = computed(() => {
  if (!saveStore?.currentSave?.playerClubId) return []
  if (currentTab.value === 'incoming') {
    return transferStore.offers.filter(o => o.toClubId === saveStore.currentSave.playerClubId)
  }
  if (currentTab.value === 'outgoing') {
    return transferStore.offers.filter(o => o.fromClubId === saveStore.currentSave.playerClubId)
  }
  return []
})

function formatCurrency(value: number) {
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 }).format(value)
}

function statusColor(status: string) {
  switch (status) {
    case 'accepted': return 'border-green-500'
    case 'rejected': return 'border-red-500'
    case 'pending': return 'border-yellow-500'
    default: return 'border-gray-300'
  }
}

function getPlayerName(id: string) {
  return allPlayers.value.find(p => p.id === id)?.name || id
}

function getClubName(id: string) {
  return allClubs.value.find(c => c.id === id)?.name || id
}

function openOfferModal(player: Player) {
  selectedPlayer.value = player
  offerForm.value.fee = player.value
  offerForm.value.salary = player.salary * 1.2
}

async function submitOffer() {
  if (!selectedPlayer.value || !saveStore?.currentSave?.playerClubId) {
    return
  }

  const offer: TransferOffer = {
    id: crypto.randomUUID(),
    playerId: selectedPlayer.value.id,
    fromClubId: saveStore.currentSave.playerClubId,
    toClubId: selectedPlayer.value.clubId || '',
    type: 'permanent',
    fee: offerForm.value.fee,
    salary: offerForm.value.salary,
    contractYears: 3,
    status: 'pending',
    date: new Date().toISOString()
  }
  
  await transferStore.sendOffer(offer)
  selectedPlayer.value = null
  currentTab.value = 'outgoing'
}

async function handleOffer(id: string, action: 'accept' | 'reject') {
  if (action === 'accept') {
    await transferStore.acceptOffer(id)
  } else {
    await transferStore.rejectOffer(id)
  }
}
</script>
