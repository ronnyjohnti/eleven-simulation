<template>
  <PageShell>
    <p v-if="loading || !club" class="p-12 text-center text-sm text-on-surface-variant">
      {{ t('common.loading') }}
    </p>
    <div v-else class="flex flex-col gap-5">
      <PageHeader :title="t('scout.title')" :club="club">
        <template #action>
          <BaseButton @click="openTab('search')">{{ t('scout.newReport') }}</BaseButton>
        </template>
      </PageHeader>
      <p v-if="error" class="text-sm text-error" role="alert">{{ error }}</p>

      <div class="grid grid-cols-2 xl:grid-cols-4 gap-4">
        <KpiTile
          :label="t('scout.kpis.scout')"
          icon="person_search"
          :value="scout?.name ?? t('staff.vacant')"
          :hint="scout ? t('scout.kpis.scoutHint') : t('staff.missing.scout')"
        />
        <KpiTile
          :label="t('scout.kpis.ability')"
          icon="target"
          :value="`${staffStore.effects.judgingAbility}%`"
          :hint="t('scout.kpis.abilityHint')"
        />
        <KpiTile
          :label="t('scout.kpis.potential')"
          icon="trending_up"
          :value="`${staffStore.effects.judgingPotential}%`"
          :hint="t('scout.kpis.potentialHint')"
        />
        <KpiTile
          :label="t('scout.kpis.budget')"
          icon="payments"
          :value="formatMoney(budget?.available ?? 0)"
          :hint="t('scout.kpis.budgetHint', { year: budget?.year })"
        />
      </div>
      <RouterLink
        v-if="!scout"
        :to="{ name: 'staff' }"
        class="flex items-center gap-2.5 px-4 py-3 rounded-xl border border-outline-variant/30 bg-surface-container text-sm text-on-surface hover:border-primary"
      >
        <span class="material-symbols-outlined text-[20px] text-primary">badge</span>
        {{ t('scout.hireScout') }}
      </RouterLink>

      <TabsNav :tabs="tabs" :model-value="tab" @update:model-value="openTab" />

      <template v-if="tab === 'reports'">
        <div
          v-if="reports.length === 0"
          class="bg-surface-container-low rounded-xl border border-outline-variant/15 p-10 flex flex-col items-center gap-3 text-center text-sm text-on-surface-variant"
        >
          <span class="material-symbols-outlined text-4xl">content_paste_search</span>
          {{ t('scout.noReports') }}
          <BaseButton variant="ghost" @click="openTab('suggestions')">
            {{ t('scout.seeSuggestions') }}
          </BaseButton>
        </div>
        <div v-else class="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <ScoutReportCard
            v-for="{ report, player } in reports"
            :key="report.id"
            :report="report"
            :player="player"
            :club-name="clubsById.get(player.clubId ?? '')?.name ?? t('scout.noClub')"
            :best-in-squad="bestByPosition.get(primaryPosition(player)) ?? null"
            :is-own="player.clubId === clubId"
            :watched="transferStore.isWatchlisted(player.id)"
            :can-refresh="toCareerDateKey(report.createdAt) !== date && !player.retired"
            :busy="busy"
            @negotiate="router.push({ name: 'transfers', query: { player: player.id } })"
            @watch="toggleWatch(player.id)"
            @refresh="observe(player)"
            @remove="removeReport(report.id)"
          />
        </div>
      </template>

      <template v-else-if="tab === 'suggestions'">
        <p class="text-sm text-on-surface-variant">{{ t('scout.suggestionsHint') }}</p>
        <ScoutPlayersTable
          name="scout.suggestions"
          ranked
          :title="t('scout.tabs.suggestions')"
          icon="lightbulb"
          :players="suggestions"
          :clubs="clubsById"
          :reported="reported"
          :busy="busy"
          :empty-message="t('scout.noSuggestions')"
          @observe="observe"
        />
      </template>

      <template v-else>
        <TransferMarketFiltersPanel
          v-model:filters="filters"
          :clubs="clubs"
          :has-active-filters="hasActiveMarketFilters(filters)"
          @reset="filters = createDefaultMarketFilters()"
        />
        <ScoutPlayersTable
          name="scout.search"
          :title="t('scout.searchResults')"
          icon="search"
          :players="found"
          :clubs="clubsById"
          :reported="reported"
          :busy="busy"
          :empty-message="t('scout.noPlayers')"
          @observe="observe"
        />
      </template>
    </div>
  </PageShell>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { getBestInRole, toCareerDateKey } from '@eleven/simulation-engine'
import KpiTile from '@/components/app/KpiTile.vue'
import PageHeader from '@/components/app/PageHeader.vue'
import TabsNav from '@/components/app/TabsNav.vue'
import BaseButton from '@/components/base/BaseButton.vue'
import PageShell from '@/components/base/PageShell.vue'
import ScoutPlayersTable from '@/components/scout/ScoutPlayersTable.vue'
import ScoutReportCard from '@/components/scout/ScoutReportCard.vue'
import TransferMarketFiltersPanel from '@/components/transfer/TransferMarketFilters.vue'
import { useScreenState } from '@/composables/useScreenState'
import { useScouting } from '@/composables/useScouting'
import { useScoutStore } from '@/stores/useScoutStore'
import { useStaffStore } from '@/stores/useStaffStore'
import { useTransferStore } from '@/stores/useTransferStore'
import { primaryPosition } from '@/utils/playerPositions'
import {
  createDefaultMarketFilters,
  filterMarketPlayers,
  hasActiveMarketFilters,
} from '@/utils/transferMarketFilters'
import { formatMoney } from '@/utils/money'

const TABS = [
  { id: 'reports', icon: 'description' },
  { id: 'suggestions', icon: 'lightbulb' },
  { id: 'search', icon: 'search' },
] as const
type TabId = (typeof TABS)[number]['id']

const { t } = useI18n()
const route = useRoute()
const router = useRouter()
const scoutStore = useScoutStore()
const staffStore = useStaffStore()
const transferStore = useTransferStore()
const {
  loading,
  busy,
  error,
  club,
  clubs,
  clubId,
  clubsById,
  date,
  budget,
  market,
  reported,
  suggestions,
  bestByPosition,
  observe,
  removeReport,
  toggleWatch,
} = useScouting()

const tabs = computed(() => TABS.map((item) => ({ ...item, label: t(`scout.tabs.${item.id}`) })))
const tab = computed<TabId>(() => TABS.find((item) => item.id === route.query.tab)?.id ?? 'reports')
function openTab(id: TabId) {
  void router.replace({ query: { ...route.query, tab: id } })
}

const scout = computed(() => getBestInRole(staffStore.staff, 'scout'))
/** Reports whose player is gone from the career, as after an import, have nothing to show. */
const reports = computed(() =>
  scoutStore.reports.flatMap((report) =>
    report.player ? [{ report, player: report.player }] : [],
  ),
)

const filters = useScreenState('scout.filters', createDefaultMarketFilters)
const found = computed(() => filterMarketPlayers(market.value, filters.value, date.value))
</script>
