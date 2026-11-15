<template>
  <PageShell>
    <div class="tabs">
      <button
        v-for="tab in tabs"
        :key="tab.id"
        type="button"
        class="tab"
        :class="{ active: currentTab === tab.id }"
        @click="currentTab = tab.id"
      >
        {{ t(`transfers.tabs.${tab.id}`) }}
      </button>
    </div>
    <div v-if="transferStore.transferBan.active" class="ban-banner" role="alert">
      <strong>{{ t('finances.transferBanActive') }}:</strong>
      <span>{{ t('transfers.banActive') }}</span>
    </div>
    <p v-if="actionError" class="error" role="alert">
      {{ actionError }}
    </p>

    <!-- Mercado -->
    <template v-if="currentTab === 'market'">
      <div class="filter-bar">
        <input
          v-model="filters.query"
          type="text"
          :placeholder="t('common.search')"
          class="search"
        />
        <select v-model="filters.position" class="filter-input">
          <option value="">{{ t('transfers.filters.position') }}: {{ t('transfers.filters.allPositions') }}</option>
          <option v-for="pos in positionOptions" :key="pos" :value="pos">{{ pos }}</option>
        </select>
        <select v-model="filters.clubId" class="filter-input">
          <option value="">{{ t('transfers.filters.club') }}: {{ t('transfers.filters.allClubs') }}</option>
          <option v-for="club in otherClubs" :key="club.id" :value="club.id">{{ club.name }}</option>
        </select>
        <input
          v-model.number="filters.minAge"
          type="number"
          min="15"
          max="45"
          :placeholder="t('transfers.filters.minAge')"
          class="filter-input num"
        />
        <input
          v-model.number="filters.maxAge"
          type="number"
          min="15"
          max="45"
          :placeholder="t('transfers.filters.maxAge')"
          class="filter-input num"
        />
        <input
          v-model.number="filters.minOvr"
          type="number"
          min="1"
          max="99"
          :placeholder="t('transfers.filters.minOvr')"
          class="filter-input num"
        />
        <input
          v-model.number="filters.maxOvr"
          type="number"
          min="1"
          max="99"
          :placeholder="t('transfers.filters.maxOvr')"
          class="filter-input num"
        />
        <input
          v-model.number="filters.minValue"
          type="number"
          min="0"
          step="50000"
          :placeholder="t('transfers.filters.minValue')"
          class="filter-input num"
        />
        <input
          v-model.number="filters.maxValue"
          type="number"
          min="0"
          step="50000"
          :placeholder="t('transfers.filters.maxValue')"
          class="filter-input num"
        />
        <BaseButton
          v-if="hasActiveFilters"
          variant="ghost"
          radius="control"
          @click="resetFilters"
        >
          {{ t('transfers.filters.clear') }}
        </BaseButton>
      </div>
      <div class="card-grid">
        <article v-for="p in filteredPlayers" :key="p.id" class="player-card">
          <PlayerPhoto :player-id="p.id" :name="p.name" :size="64" class="clickable" @click="goToPlayer(p.id)" />
          <h3 class="name link-text" @click="goToPlayer(p.id)">{{ p.name }}</h3>
          <span class="pos">
            {{ playerPosition(p) }} • OVR {{ playerOverall(p) }} • {{ p.age }}y
          </span>
          <span class="muted" :class="{ 'link-text': Boolean(p.clubId) }" @click="p.clubId && goToClub(p.clubId)">
            {{ getClubName(p.clubId ?? '') }}
          </span>
          <span class="value">{{ formatCurrency(p.value) }}</span>
          <div class="card-actions">
            <BaseButton
              variant="ghost"
              radius="control"
              @click="toggleWatchlist(p.id)"
            >
              {{
                transferStore.isWatchlisted(p.id)
                  ? t('transfers.watchlist.remove')
                  : t('transfers.watchlist.add')
              }}
            </BaseButton>
            <BaseButton variant="accent" radius="control" @click="openOfferModal(p)">
              {{ t('transfers.makeOffer') }}
            </BaseButton>
          </div>
        </article>
      </div>
      <p v-if="filteredPlayers.length === 0" class="muted">{{ t('common.empty') }}</p>
    </template>

    <!-- Lista de Preferências -->
    <template v-else-if="currentTab === 'watchlist'">
      <p v-if="watchlistedPlayers.length === 0" class="muted">
        {{ t('transfers.watchlist.empty') }}
      </p>
      <div v-else class="card-grid">
        <article v-for="p in watchlistedPlayers" :key="p.id" class="player-card">
          <PlayerPhoto :player-id="p.id" :name="p.name" :size="64" class="clickable" @click="goToPlayer(p.id)" />
          <h3 class="name link-text" @click="goToPlayer(p.id)">{{ p.name }}</h3>
          <span class="pos">
            {{ playerPosition(p) }} • OVR {{ playerOverall(p) }} • {{ p.age }}y
          </span>
          <span class="muted" :class="{ 'link-text': Boolean(p.clubId) }" @click="p.clubId && goToClub(p.clubId)">
            {{ getClubName(p.clubId ?? '') }}
          </span>
          <span class="value">{{ formatCurrency(p.value) }}</span>
          <div class="card-actions">
            <BaseButton variant="ghost" radius="control" @click="toggleWatchlist(p.id)">
              {{ t('transfers.watchlist.remove') }}
            </BaseButton>
            <BaseButton
              v-if="p.clubId && p.clubId !== saveStore.currentSave?.playerClubId"
              variant="accent"
              radius="control"
              @click="openOfferModal(p)"
            >
              {{ t('transfers.makeOffer') }}
            </BaseButton>
          </div>
        </article>
      </div>
    </template>

    <!-- Parcelas e Dívidas -->
    <template v-else-if="currentTab === 'obligations'">
      <TransferObligationsPanel
        :obligations="transferStore.obligations"
        :transfer-ban="transferStore.transferBan"
        :current-club-id="saveStore.currentSave?.playerClubId ?? ''"
        :career-mode="saveStore.currentSave?.careerMode ?? 'manager'"
        :current-date="saveStore.currentSave?.currentDate ?? new Date().toISOString()"
        :player-names="playerNameMap"
        :club-names="clubNameMap"
        :on-pay-installment="handlePayInstallment"
        :on-renegotiate="handleRenegotiate"
      />
    </template>

    <!-- Recebidas / Enviadas -->
    <template v-else-if="currentTab === 'incoming' || currentTab === 'outgoing'">
      <p v-if="filteredOffers.length === 0" class="muted">{{ t('common.empty') }}</p>
      <div v-else class="offer-list">
        <article
          v-for="o in filteredOffers"
          :key="o.id"
          class="offer-card"
          :class="'st-' + o.status"
        >
          <div class="stack">
            <h3 class="name">{{ getPlayerName(o.playerId) }}</h3>
            <span class="pos"
              >{{ o.type === 'loan' ? t('transfers.types.loan') : t('transfers.types.buy') }} •
              {{ formatCurrency(o.fee) }}</span
            >
            <span class="muted">{{ formatCurrency(o.salary) }}/wk</span>
            <span v-if="o.responseReason" class="muted">{{ o.responseReason }}</span>
          </div>
          <div class="side">
            <BasePill>{{ t(`transfers.status.${o.status}`) }}</BasePill>
            <div
              v-if="(currentTab === 'incoming' && (o.status === 'pending' || o.status === 'countered')) || (currentTab === 'outgoing' && o.status === 'countered')"
              class="row-actions"
            >
              <BaseButton variant="primary" radius="control" @click="handleOffer(o.id, 'accept')">
                {{ t('transfers.accept') }}
              </BaseButton>
              <BaseButton
                v-if="currentTab === 'incoming' && o.status === 'pending'"
                variant="accent"
                radius="control"
                @click="openCounterModal(o)"
              >
                {{ t('transfers.counter') }}
              </BaseButton>
              <BaseButton variant="ghost" radius="control" @click="handleOffer(o.id, 'reject')">
                {{ t('transfers.reject') }}
              </BaseButton>
            </div>
          </div>
        </article>
      </div>
    </template>

    <!-- Histórico -->
    <template v-else>
      <p v-if="transferStore.history.length === 0" class="muted">{{ t('common.empty') }}</p>
      <div v-else class="history">
        <div v-for="rec in transferStore.history" :key="rec.id" class="hist-row">
          <span class="muted">{{ new Date(rec.date).toLocaleDateString() }}</span>
          <span>{{ getPlayerName(rec.playerId) }}</span>
          <span class="muted"
            >{{ getClubName(rec.fromClubId) }} → {{ getClubName(rec.toClubId) }}</span
          >
          <strong>{{ formatCurrency(rec.fee) }}</strong>
        </div>
      </div>
    </template>

    <!-- Modal de proposta -->
    <div v-if="selectedPlayer" class="overlay" @click.self="selectedPlayer = null">
      <div class="modal">
        <header class="modal-head">
          <h2>{{ t('transfers.makeOffer') }}</h2>
          <button class="x" aria-label="Fechar" @click="selectedPlayer = null">
            <svg
              viewBox="0 0 24 24"
              width="14"
              height="14"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
            >
              <path d="M18 6 6 18M6 6l12 12" />
            </svg>
          </button>
        </header>
        <div class="modal-body">
          <p class="muted">
            {{ selectedPlayer.name }} •
            {{ t('transfers.marketValue', { value: formatCurrency(selectedPlayer.value) }) }}
          </p>
          <label>
            <span>{{ t('transfers.offerType') }}</span>
            <select v-model="offerForm.type" @change="onOfferTypeChange">
              <option value="permanent">{{ t('transfers.types.permanent') }}</option>
              <option value="loan" :disabled="!selectedPlayer.clubId">
                {{ t('transfers.types.loan') }}
              </option>
            </select>
          </label>
          <label>
            <span>{{ t('transfers.offerAmount') }}</span>
            <input v-model.number="offerForm.fee" type="number" min="0" />
          </label>
          <label v-if="offerForm.type === 'permanent'">
            <span>{{ t('transfers.salary') }}</span>
            <input v-model.number="offerForm.salary" type="number" min="500" />
          </label>
          <template v-else>
            <label>
              <span>{{ t('transfers.loanDuration') }}</span>
              <select v-model.number="offerForm.loanMonths">
                <option :value="6">{{ t('transfers.monthsCount', { count: 6 }) }}</option>
                <option :value="12">{{ t('transfers.monthsCount', { count: 12 }) }}</option>
              </select>
            </label>
            <label>
              <span>{{ t('transfers.salaryShare') }}</span>
              <select v-model.number="offerForm.salaryShare">
                <option :value="0.5">50%</option>
                <option :value="0.75">75%</option>
                <option :value="1">100%</option>
              </select>
            </label>
          </template>
          <div v-if="offerForm.type === 'permanent'" class="schedule-box">
            <div class="schedule-head">
              <span>{{ t('transfers.schedule.title') }}</span>
              <BaseButton variant="ghost" radius="control" @click="addOfferInstallment">
                {{ t('transfers.schedule.addInstallment') }}
              </BaseButton>
            </div>
            <div v-for="(inst, idx) in offerSchedule" :key="inst.id" class="schedule-row">
              <input
                v-model.number="inst.amount"
                type="number"
                min="1"
                :aria-label="t('transfers.schedule.amount')"
              />
              <input
                v-model="inst.dueDate"
                type="date"
                :aria-label="t('transfers.schedule.dueDate')"
              />
              <BaseButton
                v-if="offerSchedule.length > 1"
                variant="ghost"
                radius="control"
                @click="removeOfferInstallment(idx)"
              >
                {{ t('transfers.schedule.removeInstallment') }}
              </BaseButton>
            </div>
            <span class="muted">
              {{ t('transfers.schedule.totalScheduled', { total: formatCurrency(scheduledTotal) }) }}
            </span>
          </div>
          <p v-if="modalError" class="error" role="alert">{{ modalError }}</p>
        </div>
        <footer class="modal-foot">
          <BaseButton variant="ghost" radius="control" @click="selectedPlayer = null">{{
            t('common.cancel')
          }}</BaseButton>
          <BaseButton variant="accent" radius="control" @click="submitOffer">{{
            t('common.confirm')
          }}</BaseButton>
        </footer>
      </div>
    </div>

    <!-- Modal de contraproposta -->
    <div v-if="counteringOffer" class="overlay" @click.self="counteringOffer = null">
      <div class="modal">
        <header class="modal-head">
          <h2>{{ t('transfers.counter') }}</h2>
          <button class="x" aria-label="Fechar" @click="counteringOffer = null">
            <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M18 6 6 18M6 6l12 12" />
            </svg>
          </button>
        </header>
        <div class="modal-body">
          <p class="muted">
            Jogador: {{ getPlayerName(counteringOffer.playerId) }} • Proposta original: {{ formatCurrency(counteringOffer.fee) }}
          </p>
          <label>
            <span>Novo valor exigido</span>
            <input v-model.number="counterAmount" type="number" min="0" step="10000" />
          </label>
          <p v-if="modalError" class="error" role="alert">{{ modalError }}</p>
        </div>
        <footer class="modal-foot">
          <BaseButton variant="ghost" radius="control" @click="counteringOffer = null">
            {{ t('common.cancel') }}
          </BaseButton>
          <BaseButton variant="accent" radius="control" @click="submitCounterOffer">
            Enviar Contraproposta
          </BaseButton>
        </footer>
      </div>
    </div>
  </PageShell>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { useTransferStore } from '@/stores/useTransferStore'
import type { Player, PositionCode, TransferInstallment, TransferOffer } from '@eleven/shared-types'
import { addCareerDays, addCareerMonths, toCareerDateKey } from '@eleven/simulation-engine'
import playersRepo from '@/db/repositories/playersRepo'
import clubsRepo from '@/db/repositories/clubsRepo'
import { useSaveStore } from '@/stores/useSaveStore'
import { calculatePlayerOverall, primaryPosition } from '@/utils/playerPositions'
import { generateUuid } from '@/utils/uuid'
import {
  createDefaultMarketFilters,
  filterMarketPlayers,
  hasActiveMarketFilters,
} from '@/utils/transferMarketFilters'
import PageShell from '@/components/base/PageShell.vue'
import BaseButton from '@/components/base/BaseButton.vue'
import BasePill from '@/components/base/BasePill.vue'
import PlayerPhoto from '@/components/app/PlayerPhoto.vue'
import TransferObligationsPanel from '@/components/transfer/TransferObligationsPanel.vue'

const { t } = useI18n()
const router = useRouter()
const transferStore = useTransferStore()
const saveStore = useSaveStore()

const tabs = [
  { id: 'market', label: 'Mercado' },
  { id: 'watchlist', label: 'Lista de Preferências' },
  { id: 'obligations', label: 'Parcelas e Dívidas' },
  { id: 'incoming', label: 'Recebidas' },
  { id: 'outgoing', label: 'Enviadas' },
  { id: 'history', label: 'Histórico' },
]
const positionOptions: PositionCode[] = [
  'GK',
  'CB',
  'LB',
  'RB',
  'LWB',
  'RWB',
  'CDM',
  'CM',
  'LM',
  'RM',
  'CAM',
  'LW',
  'RW',
  'ST',
  'CF',
]
const currentTab = ref('market')
const filters = ref(createDefaultMarketFilters())
const allPlayers = ref<Player[]>([])
const allClubs = ref<{ id: string; name: string }[]>([])

const selectedPlayer = ref<Player | null>(null)
const offerForm = ref<{
  type: 'permanent' | 'loan'
  fee: number
  salary: number
  loanMonths: number
  salaryShare: number
}>({
  type: 'permanent',
  fee: 0,
  salary: 0,
  loanMonths: 12,
  salaryShare: 1,
})
const offerSchedule = ref<TransferInstallment[]>([])
const counteringOffer = ref<TransferOffer | null>(null)
const counterAmount = ref(0)
const actionError = ref('')
const modalError = ref('')

onMounted(async () => {
  const clubId = saveStore.currentSave?.playerClubId
  const currentDate = saveStore.currentSave?.currentDate
  if (currentDate) {
    await transferStore.processDueLoanReturns(currentDate)
  }
  if (clubId) {
    await transferStore.loadTransferData(clubId)
  }
  allPlayers.value = await playersRepo.getAll()
  allClubs.value = await clubsRepo.getAll()
})

const hasActiveFilters = computed(() => hasActiveMarketFilters(filters.value))

const otherClubs = computed(() => {
  const clubId = saveStore.currentSave?.playerClubId
  return allClubs.value.filter((club) => club.id !== clubId)
})

const playerNameMap = computed(() => new Map(allPlayers.value.map((p) => [p.id, p.name])))
const clubNameMap = computed(() => new Map(allClubs.value.map((c) => [c.id, c.name])))

const filteredPlayers = computed(() => {
  const clubId = saveStore.currentSave?.playerClubId
  const availablePlayers = allPlayers.value.filter(
    (player) => player.clubId && player.clubId !== clubId,
  )
  return filterMarketPlayers(availablePlayers, filters.value).slice(0, 50)
})

const watchlistedPlayers = computed(() => {
  const byId = new Map(allPlayers.value.map((player) => [player.id, player]))
  return transferStore.watchlist
    .map((entry) => byId.get(entry.playerId))
    .filter((player): player is Player => Boolean(player))
})

const scheduledTotal = computed(() =>
  offerSchedule.value.reduce(
    (sum, inst) => sum + (Number.isFinite(inst.amount) ? inst.amount : 0),
    0,
  ),
)

const filteredOffers = computed(() => {
  const clubId = saveStore.currentSave?.playerClubId
  if (!clubId) return []
  if (currentTab.value === 'incoming') {
    return transferStore.offers.filter((o) => o.toClubId === clubId)
  }
  if (currentTab.value === 'outgoing') {
    return transferStore.offers.filter((o) => o.fromClubId === clubId)
  }
  return []
})

function resetFilters() {
  filters.value = createDefaultMarketFilters()
}

function playerPosition(player: Player): string {
  return primaryPosition(player) ?? '—'
}

function playerOverall(player: Player): number {
  return calculatePlayerOverall(player)
}

function formatCurrency(value: number) {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    maximumFractionDigits: 0,
  }).format(value)
}

function getPlayerName(id: string) {
  return playerNameMap.value.get(id) ?? id
}

function getClubName(id: string) {
  return clubNameMap.value.get(id) ?? id
}

function goToPlayer(playerId: string) {
  router.push({ name: 'player', params: { id: playerId } })
}

function goToClub(clubId: string) {
  router.push({ name: 'club', params: { id: clubId } })
}

async function toggleWatchlist(playerId: string) {
  const save = saveStore.currentSave
  if (!save) return
  await transferStore.toggleWatchlist(save.playerClubId, playerId, save.currentDate)
}

function openOfferModal(player: Player) {
  selectedPlayer.value = player
  modalError.value = ''
  offerForm.value.type = 'permanent'
  offerForm.value.fee = player.value
  offerForm.value.salary = Math.round(player.salary * 1.2)
  offerForm.value.loanMonths = 12
  offerForm.value.salaryShare = 1
  const baseDate = toCareerDateKey(saveStore.currentSave?.currentDate ?? new Date().toISOString())
  offerSchedule.value = [
    {
      id: `inst_${Date.now()}_1`,
      amount: player.value,
      dueDate: baseDate,
    },
  ]
}

function onOfferTypeChange() {
  if (!selectedPlayer.value) return
  if (offerForm.value.type === 'loan') {
    offerForm.value.fee = 0
    offerForm.value.salary = selectedPlayer.value.salary
  } else {
    offerForm.value.fee = selectedPlayer.value.value
    offerForm.value.salary = Math.round(selectedPlayer.value.salary * 1.2)
  }
}

function addOfferInstallment() {
  const last = offerSchedule.value[offerSchedule.value.length - 1]
  const baseDate = toCareerDateKey(saveStore.currentSave?.currentDate ?? new Date().toISOString())
  const nextDate = last?.dueDate ? addCareerDays(last.dueDate, 30) : addCareerDays(baseDate, 30)
  offerSchedule.value.push({
    id: `inst_${Date.now()}_${offerSchedule.value.length + 1}`,
    amount: 0,
    dueDate: nextDate,
  })
}

function removeOfferInstallment(index: number) {
  offerSchedule.value.splice(index, 1)
}

async function submitOffer() {
  const save = saveStore.currentSave
  if (!selectedPlayer.value || !save) return
  actionError.value = ''
  modalError.value = ''
  const isLoan = offerForm.value.type === 'loan'
  const baseDate = toCareerDateKey(save.currentDate)
  const offer: TransferOffer = {
    id: generateUuid(),
    playerId: selectedPlayer.value.id,
    fromClubId: save.playerClubId,
    toClubId: selectedPlayer.value.clubId ?? '',
    type: offerForm.value.type,
    fee: offerForm.value.fee,
    salary: offerForm.value.salary,
    contractYears: isLoan ? 1 : 3,
    status: 'pending',
    date: save.currentDate,
    ...(isLoan
      ? {
          loan: {
            id: generateUuid(),
            playerId: selectedPlayer.value.id,
            fromClubId: selectedPlayer.value.clubId ?? '',
            toClubId: save.playerClubId,
            startDate: baseDate,
            endDate: addCareerMonths(baseDate, offerForm.value.loanMonths),
            salaryShare: offerForm.value.salaryShare,
          },
        }
      : {
          paymentSchedule: offerSchedule.value.map((inst) => ({ ...inst })),
        }),
  }
  try {
    await transferStore.sendOffer(offer)
    allPlayers.value = await playersRepo.getAll()
    selectedPlayer.value = null
    currentTab.value = 'outgoing'
  } catch (error) {
    modalError.value = error instanceof Error ? error.message : t('transfers.actionFailed')
  }
}

function openCounterModal(offer: TransferOffer) {
  counteringOffer.value = offer
  counterAmount.value = Math.round(offer.fee * 1.25)
  modalError.value = ''
}

async function submitCounterOffer() {
  if (!counteringOffer.value) return
  modalError.value = ''
  try {
    await transferStore.counterOffer(counteringOffer.value.id, counterAmount.value)
    counteringOffer.value = null
    allPlayers.value = await playersRepo.getAll()
  } catch (error) {
    modalError.value = error instanceof Error ? error.message : t('transfers.actionFailed')
  }
}

async function handleOffer(id: string, action: 'accept' | 'reject') {
  actionError.value = ''
  try {
    if (action === 'accept') {
      await transferStore.acceptOffer(id)
    } else {
      await transferStore.rejectOffer(id)
    }
    allPlayers.value = await playersRepo.getAll()
  } catch (error) {
    actionError.value = error instanceof Error ? error.message : t('transfers.actionFailed')
  }
}

async function handlePayInstallment(obligationId: string, installmentId: string) {
  const currentDate = saveStore.currentSave?.currentDate ?? new Date().toISOString()
  await transferStore.payInstallment(obligationId, installmentId, currentDate)
}

async function handleRenegotiate(obligationId: string, schedule: TransferInstallment[]) {
  const currentDate = saveStore.currentSave?.currentDate ?? new Date().toISOString()
  await transferStore.renegotiateDebt(obligationId, schedule, currentDate)
}
</script>

<style scoped>
.tabs {
  display: flex;
  gap: var(--spacing-xs);
  flex-wrap: wrap;
}
.tab {
  padding: 8px 14px;
  border-radius: var(--radius-pill);
  border: 1px solid var(--color-border);
  background: var(--color-surface);
  color: var(--color-text-secondary);
  font-family: var(--font-mono);
  font-size: 11px;
  cursor: pointer;
}
.tab.active {
  background: var(--color-primary);
  border-color: var(--color-primary);
  color: var(--color-on-primary);
  font-weight: 700;
}
.search {
  width: 100%;
  padding: 10px 12px;
  border-radius: var(--radius-control);
  border: 1px solid var(--color-border);
  background: var(--color-surface);
  color: var(--color-text);
  font-size: 13px;
}
.card-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(170px, 1fr));
  gap: var(--spacing-sm);
}
.player-card,
.offer-card {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  padding: var(--spacing-md);
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-card);
  box-shadow: var(--shadow-card);
}
.clickable {
  cursor: pointer;
}
.link-text {
  cursor: pointer;
  transition: color 0.15s ease;
}
.link-text:hover {
  color: var(--color-primary);
  text-decoration: underline;
}
.offer-card {
  flex-direction: row;
  justify-content: space-between;
  align-items: center;
  text-align: left;
}
.offer-card.st-pending {
  border-left: 4px solid var(--color-accent);
}
.offer-card.st-accepted {
  border-left: 4px solid var(--color-primary);
}
.offer-card.st-rejected {
  border-left: 4px solid var(--color-danger);
}
.name {
  margin: 0;
  font-size: 13px;
  font-weight: 600;
  color: var(--color-text);
  text-align: center;
}
.pos,
.muted {
  font-family: var(--font-mono);
  font-size: 11px;
  color: var(--color-text-secondary);
}
.error {
  color: var(--color-danger);
  font-size: 12px;
}
.value {
  font-family: var(--font-display);
  font-size: 16px;
  font-weight: 600;
  color: var(--color-primary);
}
.stack {
  display: grid;
  gap: 2px;
}
.side {
  display: grid;
  justify-items: end;
  gap: 8px;
}
.row-actions {
  display: flex;
  gap: 8px;
}
.history,
.hist-row {
  display: grid;
}
.history {
  gap: 6px;
}
.hist-row {
  grid-template-columns: 90px 1fr auto auto;
  align-items: center;
  gap: 10px;
  padding: 10px 14px;
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-control);
  font-size: 13px;
  color: var(--color-text);
}
.overlay {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.5);
  display: grid;
  place-items: center;
  z-index: 50;
}
.modal {
  width: min(420px, calc(100vw - 32px));
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-card);
  overflow: hidden;
}
.modal-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 14px 16px;
  border-bottom: 1px solid var(--color-border);
}
.modal-head h2 {
  margin: 0;
  font-size: 15px;
  color: var(--color-text);
}
.x {
  background: none;
  border: none;
  color: var(--color-text-secondary);
  cursor: pointer;
}
.modal-body {
  padding: 16px;
  display: grid;
  gap: 12px;
}
.modal-body label {
  display: grid;
  gap: 4px;
  font-size: 12px;
  color: var(--color-text-secondary);
}
.modal-body input,
.modal-body select {
  padding: 10px 12px;
  border-radius: var(--radius-control);
  border: 1px solid var(--color-border);
  background: var(--color-bg);
  color: var(--color-text);
}
.modal-foot {
  display: flex;
  justify-content: end;
  gap: 8px;
  padding: 14px 16px;
  border-top: 1px solid var(--color-border);
}
.ban-banner {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  padding: 12px 14px;
  border-radius: var(--radius-card);
  background: color-mix(in srgb, var(--color-danger) 14%, transparent);
  border: 1px solid color-mix(in srgb, var(--color-danger) 45%, transparent);
  color: var(--color-text);
  font-size: 13px;
}
.filter-bar {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
}
.filter-input {
  padding: 8px 10px;
  border-radius: var(--radius-control);
  border: 1px solid var(--color-border);
  background: var(--color-surface);
  color: var(--color-text);
  font-size: 12px;
}
.filter-input.num {
  width: 96px;
}
.card-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  justify-content: center;
}
.schedule-box {
  display: grid;
  gap: 8px;
  padding-top: 8px;
  border-top: 1px solid var(--color-border);
}
.schedule-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
  font-size: 12px;
  font-weight: 600;
}
.schedule-row {
  display: grid;
  grid-template-columns: 1fr 1fr auto;
  gap: 8px;
  align-items: center;
}
.schedule-row input {
  padding: 6px 8px;
  border-radius: var(--radius-control);
  border: 1px solid var(--color-border);
  background: var(--color-bg);
  color: var(--color-text);
}
</style>
