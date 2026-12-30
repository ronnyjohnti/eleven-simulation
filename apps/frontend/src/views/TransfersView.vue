<template>
  <PageShell>
    <div class="flex flex-col gap-6">
      <!-- 1. Executive Transfer Banner & Pulsing Window Status + 4 KPI Cards -->
      <TransferHeaderKpis
        :balance="currentClub?.finances?.balance ?? 0"
        :wage-budget="weeklyWageLimit"
        :current-wages="currentWagesTotal"
        :obligations-total="obligationsPayableTotal"
        :transfer-ban="transferStore.transferBan"
      />

      <!-- Action feedback alert if any -->
      <div v-if="actionError" class="p-3 rounded bg-error-container/20 border border-error/50 text-error text-body-sm font-medium" role="alert">
        {{ actionError }}
      </div>

      <!-- 2. Transfer Market Navigation Tabs (6 Tabs) -->
      <nav class="flex items-center gap-2 border-b border-outline-variant pb-px overflow-x-auto select-none">
        <button
          v-for="tab in tabs"
          :key="tab.id"
          type="button"
          class="flex items-center gap-2 px-4 py-3 text-label-md font-label-md border-b-2 whitespace-nowrap transition-colors"
          :class="
            currentTab === tab.id
              ? 'border-primary text-primary bg-surface-container-low/50 rounded-t'
              : 'border-transparent text-on-surface-variant hover:text-on-surface'
          "
          @click="currentTab = tab.id"
        >
          <span class="material-symbols-outlined text-[18px]">{{ tab.icon }}</span>
          <span>{{ t(`transfers.tabs.${tab.id}`) }}</span>
          <span
            v-if="tabBadge(tab.id) !== null"
            class="px-1.5 py-0.2 rounded text-[10px] font-data-mono font-bold"
            :class="
              currentTab === tab.id
                ? 'bg-primary-container text-on-primary'
                : 'bg-surface-container-high text-on-surface-variant'
            "
          >
            {{ tabBadge(tab.id) }}
          </span>
        </button>
      </nav>

      <!-- 3. Tab Contents -->
      <!-- Tab 1: Mercado -->
      <div v-if="currentTab === 'market'" class="flex flex-col gap-4">
        <TransferMarketFiltersPanel
          :filters="filters"
          :clubs="otherClubs"
          :has-active-filters="hasActiveFilters"
          @update:filters="filters = $event"
          @reset="resetFilters"
        />
        <TransferMarketTable
          :players="filteredPlayers"
          :is-watchlisted="transferStore.isWatchlisted"
          :get-club-name="getClubName"
          @negotiate="openNegotiationModal"
          @toggle-watchlist="toggleWatchlist"
          @view-player="goToPlayer"
          @view-club="goToClub"
        />
      </div>

      <!-- Tab 2: Watchlist -->
      <div v-else-if="currentTab === 'watchlist'">
        <TransferWatchlistTable
          :players="watchlistedPlayers"
          :get-club-name="getClubName"
          @negotiate="openNegotiationModal"
          @remove="toggleWatchlist"
          @view-player="goToPlayer"
          @view-club="goToClub"
        />
      </div>

      <!-- Tab 3: Parcelas & Obrigações -->
      <div v-else-if="currentTab === 'obligations'">
        <TransferObligationsPanel
          :obligations="transferStore.obligations"
          :clauses="activeClauses"
          :transfer-ban="transferStore.transferBan"
          :current-club-id="saveStore.currentSave?.playerClubId ?? ''"
          :career-mode="saveStore.currentSave?.careerMode ?? 'manager'"
          :current-date="saveStore.currentSave?.currentDate ?? new Date().toISOString()"
          :player-names="playerNameMap"
          :club-names="clubNameMap"
          :on-pay-installment="handlePayInstallment"
          :on-renegotiate="handleRenegotiate"
        />
      </div>

      <!-- Tab 4 & 5: Propostas Recebidas / Enviadas -->
      <div v-else-if="currentTab === 'incoming' || currentTab === 'outgoing'">
        <TransferOffersList
          :offers="filteredOffers"
          :players="allPlayers"
          :is-incoming="currentTab === 'incoming'"
          :current-date="saveStore.currentSave?.currentDate ?? new Date().toISOString()"
          :get-player-name="getPlayerName"
          :get-club-name="getClubName"
          :get-currency="getCurrency"
          @accept="handleOffer($event, 'accept')"
          @reject="handleOffer($event, 'reject')"
          @counter="openCounterModal"
          @talk="talkingOffer = $event"
          @view-player="goToPlayer"
        />
      </div>

      <!-- Tab 6: Histórico -->
      <div v-else-if="currentTab === 'history'">
        <TransferHistoryPanel
          :initial-scope="String(route.query.scope ?? '')"
          :get-player-name="getPlayerName"
          :get-club-name="getClubName"
          @view-player="goToPlayer"
        />
      </div>

      <!-- 4. Modals -->
      <NegotiationDialogs
        :clubs="allClubs"
        :player="negotiatingPlayer"
        :counter="counter"
        :talks="talks"
        @close="closeDialogs"
        @sent="handleSent"
        @answered="handleAnswered"
      />
    </div>
  </PageShell>
</template>

<script setup lang="ts">
import { ref, shallowRef, computed, onMounted, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import type { Player, Club, TransferInstallment, TransferOffer } from '@eleven/shared-types'
import { getActiveClauses, homeMatchesPerWeek, negotiationCurrency, playersOnPayroll, sustainableWeeklyWages, wagePaidBy } from '@eleven/simulation-engine'
import { useCalendarStore } from '@/stores/useCalendarStore'
import playersRepo from '@/db/repositories/playersRepo'
import clubsRepo from '@/db/repositories/clubsRepo'
import { useScreenState } from '@/composables/useScreenState'
import { useStaffStore } from '@/stores/useStaffStore'
import { useSaveStore } from '@/stores/useSaveStore'
import { useTransferStore } from '@/stores/useTransferStore'
import {
  createDefaultMarketFilters,
  filterMarketPlayers,
  hasActiveMarketFilters as checkActiveFilters,
} from '@/utils/transferMarketFilters'
import PageShell from '@/components/base/PageShell.vue'
import TransferHeaderKpis from '@/components/transfer/TransferHeaderKpis.vue'
import TransferMarketFiltersPanel from '@/components/transfer/TransferMarketFilters.vue'
import TransferMarketTable from '@/components/transfer/TransferMarketTable.vue'
import TransferWatchlistTable from '@/components/transfer/TransferWatchlistTable.vue'
import TransferObligationsPanel from '@/components/transfer/TransferObligationsPanel.vue'
import TransferOffersList from '@/components/transfer/TransferOffersList.vue'
import TransferHistoryPanel from '@/components/transfer/TransferHistoryPanel.vue'
import NegotiationDialogs from '@/components/transfer/NegotiationDialogs.vue'
import { errorText } from '@/utils/gameText'

const { t } = useI18n()
const route = useRoute()
const router = useRouter()
const transferStore = useTransferStore()
const saveStore = useSaveStore()
const staffStore = useStaffStore()

const tabs = [
  { id: 'market', icon: 'storefront' },
  { id: 'watchlist', icon: 'bookmark' },
  { id: 'obligations', icon: 'receipt_long' },
  { id: 'incoming', icon: 'inbox' },
  { id: 'outgoing', icon: 'send' },
  { id: 'history', icon: 'history' },
]

/** In the address, so that coming back to the screen opens the same tab. */
const currentTab = computed({
  get: () => tabs.find(({ id }) => id === route.query.tab)?.id ?? 'market',
  set: (tab) => void router.replace({ query: { tab } }),
})
const filters = useScreenState('transfers.filters', createDefaultMarketFilters)
const calendarStore = useCalendarStore()
const allPlayers = shallowRef<Player[]>([])
const allClubs = shallowRef<Club[]>([])
const currentClub = ref<Club | null>(null)

const negotiatingPlayer = ref<Player | null>(null)
const counteringOffer = ref<TransferOffer | null>(null)

const talkingOffer = ref<TransferOffer | null>(null)

function withPlayer(offer: TransferOffer | null) {
  const player = allPlayers.value.find(({ id }) => id === offer?.playerId)
  return offer && player ? { offer, player } : null
}
const counter = computed(() => withPlayer(counteringOffer.value))
const talks = computed(() => withPlayer(talkingOffer.value))
const actionError = ref('')

async function loadData(): Promise<void> {
  const clubId = saveStore.currentSave?.playerClubId
  const currentDate = saveStore.currentSave?.currentDate
  if (currentDate) {
    await transferStore.processDueLoanReturns(currentDate)
  }
  if (clubId) {
    await transferStore.loadTransferData(clubId)
    currentClub.value = (await clubsRepo.getById(clubId)) ?? null
  }
  allPlayers.value = await playersRepo.getAll()
  allClubs.value = await clubsRepo.getAll()
  await calendarStore.loadMatches()
  await staffStore.loadStaff()
}

watch(() => saveStore.currentSave?.currentDate, loadData)
onMounted(async () => {
  await loadData()
  // The scouts' screen links straight to the negotiation of a player
  const wanted = allPlayers.value.find((player) => player.id === route.query.player)
  if (wanted) openNegotiationModal(wanted)
})

const hasActiveFilters = computed(() => checkActiveFilters(filters.value))

const otherClubs = computed(() => {
  const clubId = saveStore.currentSave?.playerClubId
  return allClubs.value.filter((club) => club.id !== clubId)
})

const playerNameMap = computed(() => new Map(allPlayers.value.map((p) => [p.id, p.name])))
const clubNameMap = computed(() => new Map(allClubs.value.map((c) => [c.id, c.name])))

const filteredPlayers = computed(() => {
  const clubId = saveStore.currentSave?.playerClubId
  const availablePlayers = allPlayers.value.filter(
    (player) => !player.retired && player.clubId !== clubId,
  )
  return filterMarketPlayers(
    availablePlayers,
    filters.value,
    saveStore.currentSave?.currentDate,
  )
})

const watchlistedPlayers = computed(() => {
  const byId = new Map(allPlayers.value.map((player) => [player.id, player]))
  return transferStore.watchlist
    .map((entry) => byId.get(entry.playerId))
    .filter((player): player is Player => Boolean(player && !player.retired))
})

const incomingOffers = computed(() => {
  const clubId = saveStore.currentSave?.playerClubId
  if (!clubId) return []
  return transferStore.offers.filter((o) => o.toClubId === clubId)
})

const outgoingOffers = computed(() => {
  const clubId = saveStore.currentSave?.playerClubId
  if (!clubId) return []
  return transferStore.offers.filter((o) => o.fromClubId === clubId)
})

const filteredOffers = computed(() => {
  return currentTab.value === 'incoming' ? incomingOffers.value : outgoingOffers.value
})

/** Weekly wage bill the club's income can sustain. */
const weeklyWageLimit = computed(() => {
  const save = saveStore.currentSave
  if (!currentClub.value || !save) return 0
  return sustainableWeeklyWages(
    currentClub.value,
    homeMatchesPerWeek(currentClub.value.id, calendarStore.upcomingMatches, save.currentDate),
    save.currentDate,
    staffStore.wages,
  )
})

const currentWagesTotal = computed(() => {
  const clubId = saveStore.currentSave?.playerClubId
  if (!clubId) return 0
  return playersOnPayroll(allPlayers.value, clubId).reduce(
    (sum, player) => sum + wagePaidBy(player, clubId),
    0,
  )
})

const activeClauses = computed(() =>
  getActiveClauses(
    transferStore.offers,
    allPlayers.value,
    transferStore.obligations,
    saveStore.currentSave?.currentDate ?? new Date().toISOString(),
  ),
)

const obligationsPayableTotal = computed(() => {
  const clubId = saveStore.currentSave?.playerClubId
  if (!clubId) return 0
  return transferStore.obligations
    .filter((obl) => obl.debtorClubId === clubId)
    .reduce((sum, obl) => {
      const remaining = obl.installments
        .filter((inst) => inst.status === 'scheduled')
        .reduce((s, i) => s + i.amount + i.accruedInterest, 0)
      return sum + remaining
    }, 0)
})

function tabBadge(tabId: string): number | null {
  switch (tabId) {
    case 'market':
      return filteredPlayers.value.length
    case 'watchlist':
      return watchlistedPlayers.value.length
    case 'obligations':
      return transferStore.obligations.length
    case 'incoming':
      return incomingOffers.value.length
    case 'outgoing':
      return outgoingOffers.value.length
    default:
      return null
  }
}

function resetFilters(): void {
  filters.value = createDefaultMarketFilters()
}

function getPlayerName(id: string): string {
  return playerNameMap.value.get(id) ?? id
}

/** Offers between countries of different currencies are in euros. */
function getCurrency(offer: TransferOffer) {
  const [from, to] = [offer.fromClubId, offer.toClubId].map((id) =>
    allClubs.value.find((club) => club.id === id),
  )
  return negotiationCurrency(from, to)
}

function getClubName(id: string): string {
  if (!id) return t('player.freeAgent')
  return clubNameMap.value.get(id) ?? id
}

function goToPlayer(playerId: string): void {
  router.push({ name: 'player', params: { id: playerId } })
}

function goToClub(clubId: string): void {
  router.push({ name: 'club', params: { id: clubId } })
}

async function toggleWatchlist(playerId: string): Promise<void> {
  const save = saveStore.currentSave
  if (!save) return
  await transferStore.toggleWatchlist(save.playerClubId, playerId, save.currentDate)
}

function openNegotiationModal(player: Player): void {
  negotiatingPlayer.value = player
}

function openCounterModal(offer: TransferOffer): void {
  counteringOffer.value = offer
}

function closeDialogs(): void {
  negotiatingPlayer.value = null
  counteringOffer.value = null
  talkingOffer.value = null
}

async function handleSent(): Promise<void> {
  actionError.value = ''
  allPlayers.value = await playersRepo.getAll()
  closeDialogs()
  currentTab.value = 'outgoing'
}

async function handleAnswered(): Promise<void> {
  closeDialogs()
  allPlayers.value = await playersRepo.getAll()
}

async function handleOffer(id: string, action: 'accept' | 'reject'): Promise<void> {
  actionError.value = ''
  try {
    if (action === 'accept') {
      const offer = await transferStore.acceptOffer(id)
      // What the club accepted goes on at once with the player
      if (offer.clubAgreed && offer.status === 'pending') talkingOffer.value = offer
    } else {
      await transferStore.rejectOffer(id)
    }
    allPlayers.value = await playersRepo.getAll()
  } catch (err) {
    actionError.value = errorText(err, 'transfers.actionFailed')
  }
}

async function handlePayInstallment(obligationId: string, installmentId: string): Promise<void> {
  const currentDate = saveStore.currentSave?.currentDate ?? new Date().toISOString()
  await transferStore.payInstallment(obligationId, installmentId, currentDate)
}

async function handleRenegotiate(obligationId: string, schedule: TransferInstallment[]): Promise<void> {
  const currentDate = saveStore.currentSave?.currentDate ?? new Date().toISOString()
  await transferStore.renegotiateDebt(obligationId, schedule, currentDate)
}
</script>
