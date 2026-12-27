<template>
  <PageShell>
    <p v-if="loading" class="p-12 text-center text-sm text-on-surface-variant">
      {{ t('common.loading') }}
    </p>
    <p v-else-if="!competition" class="p-12 text-center text-sm text-on-surface-variant">
      {{ t('common.empty') }}
    </p>
    <div v-else class="flex flex-col gap-5">
      <CompetitionPicker
        :competitions="competitions"
        :selected-id="latestId"
        :own-club-id="ownClubId"
        @select="selectCompetition"
      />

      <header class="flex flex-wrap items-end justify-between gap-4">
        <div class="flex flex-col gap-1.5">
          <span class="flex items-center gap-2 text-xs text-on-surface-variant">
            <CountryFlag v-if="competition.country" :country="competition.country" size="small" />
            {{ t(`competitions.info.${competitionFormat(competition)}`) }}
          </span>
          <h1
            class="font-headline-lg text-2xl lg:text-3xl text-on-surface tracking-tight font-semibold"
          >
            {{ competition.name }}
          </h1>
        </div>
        <select
          v-if="seasons.length > 1"
          :value="competition.seasonId"
          :aria-label="t('calendar.selectSeason')"
          class="px-3 py-2 rounded-lg bg-surface-container-high border border-outline-variant/30 text-on-surface text-sm"
          @change="selectSeason(($event.target as HTMLSelectElement).value)"
        >
          <option v-for="season in seasons" :key="season.id" :value="season.id">
            {{ t('competitions.season', { season: season.label }) }}
          </option>
        </select>
        <span v-else class="text-sm text-on-surface-variant">
          {{ t('competitions.season', { season: seasonLabel(competition) }) }}
        </span>
      </header>

      <TabsNav :tabs="tabs" :model-value="tab" @update:model-value="openTab" />

      <CompetitionOverview
        v-if="tab === 'overview'"
        v-bind="common"
        :players="players"
        :zones="zones"
        :champion="champion"
        @select="selectedMatch = $event"
        @open-tab="openTab"
      />
      <CupTables
        v-else-if="tab === 'table' && isCup"
        :competition="competition"
        :matches="matches"
        :clubs="clubs"
        :own-club-id="ownClubId"
        :round-label="roundLabel"
      />
      <SectionPanel
        v-else-if="tab === 'table'"
        :title="t('standings.title')"
        icon="leaderboard"
      >
        <CompetitionTable
          :competition="competition"
          :matches="matches"
          :clubs="clubs"
          :zones="zones"
          :own-club-id="ownClubId"
        />
      </SectionPanel>
      <CompetitionBracket
        v-else-if="tab === 'bracket'"
        :competition="competition"
        :rounds="knockoutStages"
        :clubs="clubs"
        :own-club-id="ownClubId"
        :round-label="roundLabel"
        @select="selectedMatch = $event"
      />
      <CompetitionFixtures
        v-else-if="tab === 'fixtures'"
        :key="competition.id"
        :matches="matches"
        :clubs="clubs"
        :own-club-id="ownClubId"
        :round-label="roundLabel"
        @select="selectedMatch = $event"
      />
      <CompetitionStats
        v-else-if="tab === 'stats'"
        v-bind="common"
        :players="players"
        @select="selectedMatch = $event"
      />
      <CompetitionInfo
        v-else
        :competition="competition"
        :clubs="clubs"
        :zones="zones"
        :own-club-id="ownClubId"
        :champion="champion"
      />

      <MatchDetailsModal
        v-if="selectedMatch"
        :match="selectedMatch"
        :clubs="clubs"
        :subtitle="`${competition.name} • ${roundLabel(selectedMatch.round, selectedMatch.matchday)} • ${formatGameDate(selectedMatch.date)}`"
        @close="selectedMatch = null"
      />
    </div>
  </PageShell>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRoute } from 'vue-router'
import { useI18n } from 'vue-i18n'
import type { Match } from '@eleven/shared-types'
import { baseCompetitionId, phaseKind, seasonLabel } from '@eleven/simulation-engine'
import { useCompetitionCenter } from '@/composables/useCompetitionCenter'
import { competitionFormat, standingsBySide } from '@/utils/competitionStats'
import { formatGameDate } from '@/utils/gameText'
import PageShell from '@/components/base/PageShell.vue'
import CountryFlag from '@/components/app/CountryFlag.vue'
import TabsNav from '@/components/app/TabsNav.vue'
import CompetitionBracket from '@/components/competitions/CompetitionBracket.vue'
import CompetitionFixtures from '@/components/competitions/CompetitionFixtures.vue'
import CompetitionInfo from '@/components/competitions/CompetitionInfo.vue'
import CompetitionOverview from '@/components/competitions/CompetitionOverview.vue'
import SectionPanel from '@/components/app/SectionPanel.vue'
import CompetitionPicker from '@/components/competitions/CompetitionPicker.vue'
import CompetitionStats from '@/components/competitions/CompetitionStats.vue'
import CompetitionTable from '@/components/competitions/CompetitionTable.vue'
import CupTables from '@/components/competitions/CupTables.vue'
import MatchDetailsModal from '@/components/fixtures/MatchDetailsModal.vue'

const TABS = [
  { id: 'overview', icon: 'dashboard' },
  { id: 'table', icon: 'leaderboard' },
  { id: 'bracket', icon: 'account_tree' },
  { id: 'fixtures', icon: 'event' },
  { id: 'stats', icon: 'query_stats' },
  { id: 'info', icon: 'info' },
] as const
type TabId = (typeof TABS)[number]['id']

const { t } = useI18n()
const route = useRoute()
const {
  loading,
  clubs,
  players,
  matches,
  ownClubId,
  competitions,
  competition,
  seasons,
  zones,
  cupStages,
  roundLabel,
  updateQuery,
  selectCompetition,
  selectSeason,
} = useCompetitionCenter()

const selectedMatch = ref<Match | null>(null)

const isCup = computed(() => competition.value?.type === 'cup')
const latestId = computed(() => {
  const base = baseCompetitionId(competition.value?.id ?? '')
  return competitions.value.find((item) => baseCompetitionId(item.id) === base)?.id ?? ''
})

const knockoutStages = computed(() => cupStages.value.filter(({ ties }) => ties.length > 0))
const hiddenTabs = computed<TabId[]>(() => {
  if (!isCup.value) return ['bracket']
  const kinds = competition.value?.rules.cupPhases?.map(phaseKind) ?? ['knockout']
  return [
    ...(kinds.every((kind) => kind === 'knockout') ? (['table'] as const) : []),
    ...(kinds.includes('knockout') ? [] : (['bracket'] as const)),
  ]
})

const tabs = computed(() =>
  TABS.filter(({ id }) => !hiddenTabs.value.includes(id)).map((item) => ({
    ...item,
    label: t(`competitions.tabs.${item.id}`),
  })),
)
const tab = computed<TabId>(
  () => tabs.value.find((item) => item.id === route.query.tab)?.id ?? 'overview',
)
const openTab = (id: TabId) => updateQuery({ tab: id })

const champion = computed(() => {
  const current = competition.value
  if (!current) return null
  if (current.type === 'cup') return current.championId ?? null
  const isOver =
    matches.value.length > 0 && matches.value.every((match) => match.status === 'simulated')
  return isOver ? (standingsBySide(current, matches.value, 'all')[0]?.clubId ?? null) : null
})

const common = computed(() => ({
  competition: competition.value!,
  matches: matches.value,
  clubs: clubs.value,
  ownClubId: ownClubId.value,
  roundLabel,
}))
</script>
