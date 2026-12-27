<template>
  <PageShell>
    <h1 class="page-title">{{ t('finances.title') }}</h1>

    <p v-if="financeStore.error" class="error" role="alert">{{ financeStore.error }}</p>
    <div v-else-if="financeStore.isLoading" class="muted">{{ t('common.loading') }}</div>

    <div v-else class="stats">
      <div v-for="s in stats" :key="s.label" class="stat">
        <span class="label">{{ s.label }}</span>
        <span class="value">{{ formatCurrency(s.value) }}</span>
      </div>
    </div>

    <div v-if="!financeStore.isLoading && !financeStore.error" class="row">
      <section class="card chart-card">
        <h2>{{ t('finances.revenues') }} / {{ t('finances.expenses') }}</h2>
        <div class="bars">
          <div v-for="(val, cat) in financeStore.monthlyBreakdown" :key="cat" class="bar-col">
            <div class="bar-track">
              <div
                class="bar-fill"
                :class="val >= 0 ? 'pos' : 'neg'"
                :style="{ height: barHeight(val) + '%' }"
              />
            </div>
            <span class="cat">{{ financeCategoryLabel(cat) }}</span>
          </div>
          <p v-if="Object.keys(financeStore.monthlyBreakdown).length === 0" class="muted full">
            {{ t('common.empty') }}
          </p>
        </div>
      </section>

      <section class="card tx-card">
        <h2>{{ t('finances.transactions') }}</h2>
        <div v-if="recent.length === 0" class="muted">{{ t('common.empty') }}</div>
        <div v-for="(e, i) in recent" :key="i" class="tx-row">
          <div class="stack">
            <span class="tx-desc">{{ financeDescription(e) }}</span>
            <span class="muted">{{ formatGameDate(e.date) }}</span>
          </div>
          <span class="amount" :class="{ pos: e.amount >= 0 }">
            {{ e.amount >= 0 ? '+' : '' }}{{ formatCurrency(e.amount) }}
          </span>
        </div>
      </section>
    </div>

    <section v-if="!financeStore.isLoading && !financeStore.error && financeStore.club" class="row">
      <section class="card infra-card">
        <h2>{{ t('finances.infrastructure.title') }}</h2>
        <div class="infra-item">
          <div>
            <strong>{{ financeStore.club.stadium.name }}</strong>
            <p class="muted">
              {{
                t('finances.infrastructure.capacity', {
                  seats: financeStore.club.stadium.capacity.toLocaleString(locale),
                })
              }}
            </p>
          </div>
          <button
            type="button"
            class="action-btn"
            :disabled="actionBusy || financeStore.balance < stadiumQuote.cost"
            @click="handleUpgradeStadium"
          >
            {{
              t('finances.infrastructure.expand', {
                seats: stadiumQuote.seatsToAdd.toLocaleString(locale),
                cost: formatCurrency(stadiumQuote.cost),
              })
            }}
          </button>
        </div>

        <div class="infra-item">
          <div>
            <strong>{{ t('finances.infrastructure.academy') }}</strong>
            <p class="muted">
              {{ t('finances.infrastructure.level', { level: financeStore.club.youthAcademy.level }) }}
            </p>
          </div>
          <button
            v-if="academyUpgradeCost !== null"
            type="button"
            class="action-btn"
            :disabled="actionBusy || financeStore.balance < academyUpgradeCost"
            @click="handleUpgradeAcademy"
          >
            {{ t('finances.infrastructure.upgrade', { cost: formatCurrency(academyUpgradeCost) }) }}
          </button>
          <span v-else class="muted">{{ t('finances.infrastructure.maxLevel') }}</span>
        </div>

        <div v-if="boardReport" class="board-box">
          <div class="board-head">
            <strong>{{ t('finances.board.label', { target: translate(boardReport.target) }) }}</strong>
            <span class="badge" :class="boardReport.status">{{ boardReport.confidence }}%</span>
          </div>
          <p class="muted">
            {{
              t('finances.board.position', {
                position: leagueStandingInfo.position,
                total: leagueStandingInfo.totalTeams,
              })
            }}
          </p>
        </div>
        <p v-if="clubActionError" class="error" role="alert">{{ clubActionError }}</p>
      </section>

      <section class="card sponsors-card">
        <h2>{{ t('finances.sponsorDeals.title') }}</h2>
        <div v-if="financeStore.club.finances.sponsors.length > 0" class="sponsor-list">
          <div
            v-for="sp in financeStore.club.finances.sponsors"
            :key="`${sp.type}_${sp.sponsorName}`"
            class="infra-item"
          >
            <div>
              <strong>{{ sp.sponsorName }} ({{ t(`finances.sponsorDeals.types.${sp.type}`) }})</strong>
              <p class="muted">
                {{ sponsorTerms(sp) }}
              </p>
            </div>
            <span class="badge secure">{{ t('finances.sponsorDeals.active') }}</span>
          </div>
        </div>
        <p v-else class="muted">{{ t('finances.sponsorDeals.none') }}</p>

        <h3>{{ t('finances.sponsorDeals.offers') }}</h3>
        <div class="sponsor-list">
          <div v-for="offer in sponsorOffers" :key="offer.type" class="infra-item">
            <div>
              <strong>{{ offer.sponsorName }} ({{ t(`finances.sponsorDeals.types.${offer.type}`) }})</strong>
              <p class="muted">
                {{ sponsorTerms(offer) }}
              </p>
            </div>
            <button
              type="button"
              class="action-btn"
              :disabled="actionBusy"
              @click="handleSignSponsor(offer)"
            >
              {{ t('finances.sponsorDeals.sign') }}
            </button>
          </div>
        </div>
      </section>
    </section>

    <section v-if="!financeStore.isLoading && !financeStore.error" class="card obligations-card">
      <h2>{{ t('finances.obligations') }}</h2>
      <TransferObligationsPanel
        :obligations="financeStore.obligations"
        :transfer-ban="financeStore.transferBan"
        :current-club-id="currentClubId"
        :career-mode="careerMode"
        :current-date="currentDate"
        :player-names="playerNames"
        :club-names="clubNames"
        :on-pay-installment="handlePayInstallment"
        :on-renegotiate="handleRenegotiate"
      />
    </section>
  </PageShell>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import type Dexie from 'dexie'
import type { Table } from 'dexie'
import type { Club, Competition, Player, Sponsorship, TransferInstallment } from '@eleven/shared-types'
import {
  currentSeasonCompetitions,
  evaluateBoardConfidence,
  generateSponsorOffers,
  getStadiumUpgradeQuote,
  getYouthAcademyUpgradeCost,
  hashSeed,
} from '@eleven/simulation-engine'
import { useActiveDb } from '@/composables/useActiveDb'
import { useFinanceStore } from '@/stores/useFinanceStore'
import { useSaveStore } from '@/stores/useSaveStore'
import { useTransferStore } from '@/stores/useTransferStore'
import {
  errorText,
  financeCategoryLabel,
  financeDescription,
  formatGameDate,
  translate,
} from '@/utils/gameText'
import PageShell from '@/components/base/PageShell.vue'
import TransferObligationsPanel from '@/components/transfer/TransferObligationsPanel.vue'

type LookupDb = Dexie & {
  clubs: Table<Club, string>
  players: Table<Player, string>
  competitions: Table<Competition, string>
}

const { t, locale } = useI18n()
const { activeDb } = useActiveDb()
const financeStore = useFinanceStore()
const saveStore = useSaveStore()
const transferStore = useTransferStore()
const playerNames = ref(new Map<string, string>())
const clubNames = ref(new Map<string, string>())
const leagueStandingInfo = ref({ position: 1, totalTeams: 20 })
const actionBusy = ref(false)
const clubActionError = ref('')

const currentClubId = computed(() => saveStore.currentSave?.playerClubId ?? '')
const careerMode = computed(() => saveStore.currentSave?.careerMode ?? 'manager')
const currentDate = computed(() => saveStore.currentSave?.currentDate ?? new Date().toISOString())
const latestEntryDate = computed(() =>
  financeStore.entries.reduce((latest, entry) => (entry.date > latest ? entry.date : latest), ''),
)

const stats = computed(() => [
  { label: t('finances.balance'), value: financeStore.balance },
  { label: t('finances.transferBudget'), value: financeStore.finances?.transferBudget ?? 0 },
  { label: t('finances.weeklyWage'), value: financeStore.finances?.weeklyWage ?? 0 },
  {
    label: t('finances.weeklyNet'),
    value: financeStore.entries
      .filter((entry) => entry.date === latestEntryDate.value)
      .reduce((sum, entry) => sum + entry.amount, 0),
  },
  { label: t('finances.transferDebt'), value: financeStore.totalTransferDebt },
  { label: t('finances.overdueDebt'), value: financeStore.totalOverdueDebt },
])

const recent = computed(() => financeStore.entries.slice().reverse().slice(0, 8))

function barHeight(val: number): number {
  return Math.min(100, (Math.abs(val) / 5000000) * 100)
}

function formatCurrency(value: number) {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    maximumFractionDigits: 0,
  }).format(value)
}

function sponsorTerms(sponsor: Sponsorship): string {
  return t('finances.sponsorDeals.terms', {
    value: formatCurrency(sponsor.value),
    date: formatGameDate(sponsor.contractUntil),
  })
}

const stadiumQuote = computed(() =>
  financeStore.club
    ? getStadiumUpgradeQuote(financeStore.club, 5000)
    : { cost: 2_000_000, seatsToAdd: 5000, newCapacity: 5000 },
)
const academyUpgradeCost = computed(() =>
  financeStore.club ? getYouthAcademyUpgradeCost(financeStore.club) : null,
)
const boardReport = computed(() =>
  financeStore.club
    ? evaluateBoardConfidence(
        financeStore.club,
        leagueStandingInfo.value.position,
        leagueStandingInfo.value.totalTeams,
      )
    : null,
)
const sponsorOffers = computed(() => {
  if (!financeStore.club) return []
  const existingTypes = new Set(financeStore.club.finances.sponsors.map((s) => s.type))
  const seed = hashSeed(`${saveStore.currentSave?.id ?? 'save'}:${financeStore.club.id}:sponsors`)
  return generateSponsorOffers(financeStore.club, currentDate.value, seed).filter(
    (offer) => !existingTypes.has(offer.type),
  )
})

async function loadLookups(): Promise<void> {
  const db = activeDb.value as LookupDb | null
  if (!db) return
  const [clubs, players, competitions] = await Promise.all([
    db.clubs.toArray(),
    db.players.toArray(),
    db.competitions.toArray(),
  ])
  clubNames.value = new Map(clubs.map((club) => [club.id, club.name]))
  playerNames.value = new Map(players.map((player) => [player.id, player.name]))
  const clubId = currentClubId.value
  const league = currentSeasonCompetitions(competitions).find((c) => c.type === 'league' && c.clubIds.includes(clubId))
  if (league) {
    const idx = (league.standings ?? []).findIndex((s) => s.clubId === clubId)
    leagueStandingInfo.value = {
      position: idx >= 0 ? idx + 1 : Math.ceil(league.clubIds.length / 2),
      totalTeams: league.clubIds.length,
    }
  }
}

async function handleUpgradeStadium(): Promise<void> {
  actionBusy.value = true
  clubActionError.value = ''
  try {
    await financeStore.expandStadium(5000, currentDate.value)
    if (currentClubId.value) {
      await financeStore.loadFinances(currentClubId.value)
    }
  } catch (e) {
    clubActionError.value = errorText(e)
  } finally {
    actionBusy.value = false
  }
}

async function handleUpgradeAcademy(): Promise<void> {
  actionBusy.value = true
  clubActionError.value = ''
  try {
    await financeStore.upgradeAcademy(currentDate.value)
    if (currentClubId.value) {
      await financeStore.loadFinances(currentClubId.value)
    }
  } catch (e) {
    clubActionError.value = errorText(e)
  } finally {
    actionBusy.value = false
  }
}

async function handleSignSponsor(offer: Sponsorship): Promise<void> {
  actionBusy.value = true
  clubActionError.value = ''
  try {
    const plainOffer: Sponsorship = {
      type: offer.type,
      value: offer.value,
      contractUntil: offer.contractUntil,
      sponsorName: offer.sponsorName,
    }
    await financeStore.signSponsor(plainOffer, currentDate.value)
    if (currentClubId.value) {
      await financeStore.loadFinances(currentClubId.value)
    }
  } catch (e) {
    clubActionError.value = errorText(e)
  } finally {
    actionBusy.value = false
  }
}

async function handlePayInstallment(obligationId: string, installmentId: string): Promise<void> {
  await transferStore.payInstallment(obligationId, installmentId, currentDate.value)
  if (currentClubId.value) {
    await financeStore.loadFinances(currentClubId.value)
  }
}

async function handleRenegotiate(
  obligationId: string,
  schedule: TransferInstallment[],
): Promise<void> {
  await transferStore.renegotiateDebt(obligationId, schedule, currentDate.value)
  if (currentClubId.value) {
    await financeStore.loadFinances(currentClubId.value)
  }
}

onMounted(async () => {
  const clubId = saveStore.currentSave?.playerClubId
  if (clubId) {
    await Promise.all([financeStore.loadFinances(clubId), loadLookups()])
  }
})
</script>

<style scoped>
.page-title {
  font-family: var(--font-display);
  font-size: 22px;
  font-weight: 500;
  color: var(--color-text);
  margin: 0;
}
.stats {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: var(--spacing-sm);
}
.stat {
  display: grid;
  justify-items: center;
  gap: 6px;
  padding: var(--spacing-md);
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-card);
  box-shadow: var(--shadow-card);
}
.label {
  font-family: var(--font-mono);
  font-size: 11px;
  color: var(--color-text-secondary);
  text-transform: uppercase;
  letter-spacing: 0.04em;
}
.value {
  font-family: var(--font-display);
  font-size: 20px;
  font-weight: 600;
  color: var(--color-text);
}
.row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  gap: var(--spacing-sm);
}
.card {
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-card);
  box-shadow: var(--shadow-card);
  padding: var(--spacing-md);
  display: grid;
  gap: 12px;
  align-content: start;
}
.card h2 {
  margin: 0;
  font-size: 14px;
  font-weight: 600;
  color: var(--color-text);
}
.bars {
  display: flex;
  align-items: flex-end;
  gap: var(--spacing-xs);
  height: 140px;
}
.bar-col {
  flex: 1;
  display: grid;
  justify-items: center;
  gap: 6px;
  align-self: stretch;
  grid-template-rows: 1fr auto;
}
.bar-track {
  width: 100%;
  max-width: 48px;
  height: 100%;
  display: flex;
  align-items: flex-end;
  justify-content: center;
  background: var(--color-surface-muted);
  border-radius: 8px 8px 0 0;
  overflow: hidden;
}
.bar-fill {
  width: 100%;
  transition: height 300ms ease;
}
.bar-fill.pos {
  background: var(--color-primary);
}
.bar-fill.neg {
  background: var(--color-danger);
}
.cat {
  font-family: var(--font-mono);
  font-size: 10px;
  color: var(--color-text-secondary);
  text-align: center;
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.tx-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 10px;
  padding: 10px 0;
  border-bottom: 1px solid var(--color-border);
}
.tx-row:last-child {
  border-bottom: none;
}
.stack {
  display: grid;
  gap: 2px;
}
.tx-desc {
  font-size: 13px;
  color: var(--color-text);
}
.amount {
  font-family: var(--font-mono);
  font-size: 12px;
  color: var(--color-danger);
}
.amount.pos {
  color: var(--color-primary);
}
.muted,
.full {
  margin: 0;
  color: var(--color-text-secondary);
  font-size: 12px;
}
.error {
  color: var(--color-danger);
  font-size: 13px;
}
.infra-card,
.sponsors-card {
  display: grid;
  gap: 12px;
  align-content: start;
}
.infra-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 10px;
  padding: 10px 0;
  border-bottom: 1px solid var(--color-border);
}
.sponsor-list {
  display: grid;
  gap: 6px;
}
.action-btn {
  padding: 7px 12px;
  border-radius: 6px;
  border: 1px solid var(--color-primary);
  background: var(--color-primary);
  color: var(--color-on-primary);
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  white-space: nowrap;
}
.action-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}
.board-box {
  display: grid;
  gap: 4px;
  padding: 10px;
  border-radius: 8px;
  background: var(--color-bg);
  border: 1px solid var(--color-border);
}
.board-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
}
.badge {
  padding: 2px 8px;
  border-radius: 9999px;
  font-size: 11px;
  font-weight: 600;
}
.badge.secure {
  background: color-mix(in srgb, var(--color-primary) 16%, transparent);
  color: var(--color-primary);
}
.badge.warning {
  background: color-mix(in srgb, var(--color-warning) 18%, transparent);
  color: var(--color-warning);
}
.badge.critical {
  background: color-mix(in srgb, var(--color-danger) 18%, transparent);
  color: var(--color-danger);
}
.full {
  grid-column: 1 / -1;
  align-self: center;
  text-align: center;
}

@media (max-width: 900px) {
  .stats,
  .row {
    grid-template-columns: 1fr;
  }
}

@media (prefers-reduced-motion: reduce) {
  .bar-fill {
    transition: none;
  }
}
</style>
