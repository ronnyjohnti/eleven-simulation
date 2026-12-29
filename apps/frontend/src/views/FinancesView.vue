<template>
  <PageShell>
    <p v-if="financeStore.error" class="p-12 text-center text-sm text-error" role="alert">
      {{ financeStore.error }}
    </p>
    <p
      v-else-if="loading || !club || !projection"
      class="p-12 text-center text-sm text-on-surface-variant"
    >
      {{ t('common.loading') }}
    </p>
    <div v-else class="flex flex-col gap-5">
      <PageHeader :title="t('finances.title')" :club="club" />

      <TabsNav :tabs="tabs" :model-value="tab" @update:model-value="openTab" />
      <p v-if="actionError" class="text-sm text-error" role="alert">{{ actionError }}</p>

      <FinanceOverview
        v-if="tab === 'overview'"
        :club="club"
        :league="league ?? undefined"
        :date="date"
        :entries="entries"
        :projection="projection"
        :board="board"
        :obligations="financeStore.obligations"
        :debt="financeStore.totalTransferDebt"
        :overdue="financeStore.totalOverdueDebt"
        :banned="financeStore.transferBan.active"
        :player-names="playerNames"
        :club-names="clubNames"
        @open-tab="openTab"
      />
      <FinanceStatement v-else-if="tab === 'statement'" :entries="entries" />
      <FinanceWages
        v-else-if="tab === 'wages'"
        :players="payroll"
        :club-id="clubId"
        :club-names="clubNames"
        :projection="projection"
        :date="date"
      />
      <FinanceSponsors
        v-else-if="tab === 'sponsors'"
        :club="club"
        :date="date"
        :save-id="saveStore.currentSave?.id ?? ''"
        :companies="saveStore.currentSave?.companies ?? []"
        :busy="busy"
        @sign="signSponsor"
      />
      <FinanceBroadcast
        v-else-if="tab === 'broadcast'"
        :club="club"
        :league="league ?? undefined"
        :league-clubs="leagueClubs"
        :date="date"
        :save-id="saveStore.currentSave?.id ?? ''"
        :busy="busy"
        @sign="signBroadcast"
      />
      <FinanceInfrastructure
        v-else-if="tab === 'infrastructure'"
        :club="club"
        :clubs="clubs"
        :venues="venues"
        :busy="busy"
        @move="moveToVenue"
        @rent-to="rentVenueTo"
        @end-rent="endVenueRent"
        @set-rent="setVenueRent"
        @expand="expandStadium"
        @upgrade-academy="upgradeAcademy"
        @upgrade-training-center="improveTrainingCenter"
      />
      <template v-else>
        <BankDebts
          :club="club"
          :weekly-income="weeklyIncome"
          :date="date"
          :busy="busy"
          @pay="payDebt"
          @borrow="borrow"
        />
        <TransferObligationsPanel
          :obligations="financeStore.obligations"
          :clauses="clauses"
          :transfer-ban="financeStore.transferBan"
          :current-club-id="clubId"
          :career-mode="saveStore.currentSave?.careerMode ?? 'manager'"
          :current-date="date"
          :player-names="playerNames"
          :club-names="clubNames"
          :on-pay-installment="payInstallment"
          :on-renegotiate="renegotiate"
        />
      </template>
    </div>
  </PageShell>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import type { TransferInstallment } from '@eleven/shared-types'
import PageShell from '@/components/base/PageShell.vue'
import PageHeader from '@/components/app/PageHeader.vue'
import TabsNav from '@/components/app/TabsNav.vue'
import BankDebts from '@/components/finances/BankDebts.vue'
import FinanceBroadcast from '@/components/finances/FinanceBroadcast.vue'
import FinanceInfrastructure from '@/components/finances/FinanceInfrastructure.vue'
import FinanceOverview from '@/components/finances/FinanceOverview.vue'
import FinanceSponsors from '@/components/finances/FinanceSponsors.vue'
import FinanceStatement from '@/components/finances/FinanceStatement.vue'
import FinanceWages from '@/components/finances/FinanceWages.vue'
import TransferObligationsPanel from '@/components/transfer/TransferObligationsPanel.vue'
import { useClubFinances } from '@/composables/useClubFinances'
import { useFinanceStore } from '@/stores/useFinanceStore'
import { useSaveStore } from '@/stores/useSaveStore'
import { useTransferStore } from '@/stores/useTransferStore'

const TABS = [
  { id: 'overview', icon: 'dashboard' },
  { id: 'statement', icon: 'receipt_long' },
  { id: 'wages', icon: 'payments' },
  { id: 'sponsors', icon: 'handshake' },
  { id: 'broadcast', icon: 'live_tv' },
  { id: 'infrastructure', icon: 'stadium' },
  { id: 'debts', icon: 'credit_score' },
] as const
type TabId = (typeof TABS)[number]['id']

const { t } = useI18n()
const route = useRoute()
const router = useRouter()
const financeStore = useFinanceStore()
const saveStore = useSaveStore()
const transferStore = useTransferStore()
const {
  loading,
  busy,
  actionError,
  clubId,
  date,
  club,
  payroll,
  clubNames,
  playerNames,
  entries,
  projection,
  clauses,
  board,
  league,
  leagueClubs,
  weeklyIncome,
  signBroadcast,
  payDebt,
  borrow,
  signSponsor,
  expandStadium,
  clubs,
  venues,
  moveToVenue,
  rentVenueTo,
  endVenueRent,
  setVenueRent,
  upgradeAcademy,
  improveTrainingCenter,
} = useClubFinances()

const tabs = computed(() => TABS.map((item) => ({ ...item, label: t(`finances.tabs.${item.id}`) })))
const tab = computed<TabId>(
  () => TABS.find((item) => item.id === route.query.tab)?.id ?? 'overview',
)
function openTab(id: TabId) {
  void router.replace({ query: { ...route.query, tab: id } })
}

async function payInstallment(obligationId: string, installmentId: string) {
  await transferStore.payInstallment(obligationId, installmentId, date.value)
  await financeStore.loadFinances(clubId.value)
}

async function renegotiate(obligationId: string, schedule: TransferInstallment[]) {
  await transferStore.renegotiateDebt(obligationId, schedule, date.value)
  await financeStore.loadFinances(clubId.value)
}
</script>
