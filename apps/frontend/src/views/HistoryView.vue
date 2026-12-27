<template>
  <PageShell>
    <p v-if="loading" class="p-12 text-center text-sm text-on-surface-variant">
      {{ t('common.loading') }}
    </p>
    <div v-else class="flex flex-col gap-5">
      <PageHeader :title="t('nav.history')" :club="saveStore.playerClub">
        <template v-if="calendarStore.isSeasonFinished" #action>
          <BaseButton :disabled="calendarStore.isAdvancing" @click="finishSeason">
            {{ t('calendar.finishSeason') }}
          </BaseButton>
        </template>
      </PageHeader>
      <p v-if="error" class="text-sm text-error" role="alert">{{ error }}</p>
      <p v-if="feedback" class="text-sm text-primary" role="status">{{ feedback }}</p>

      <div class="grid grid-cols-2 xl:grid-cols-4 gap-4">
        <KpiTile
          :label="t('history.seasons')"
          icon="calendar_month"
          :value="finished.length"
          :hint="t('history.kpis.seasonsHint')"
        />
        <KpiTile
          :label="t('history.titles')"
          icon="trophy"
          :value="titles.length"
          :hint="t('history.kpis.titlesHint')"
        />
        <KpiTile
          :label="t('history.kpis.best')"
          icon="military_tech"
          :value="bestPosition ? t('history.career.place', { position: bestPosition }) : '—'"
          :hint="t('history.kpis.bestHint')"
        />
        <KpiTile
          :label="t('history.coachReputation')"
          icon="workspace_premium"
          :value="reputation"
          :hint="t('history.kpis.reputationHint')"
        />
      </div>

      <TabsNav :tabs="tabs" :model-value="tab" @update:model-value="openTab" />

      <template v-if="tab === 'career'">
        <CareerTable :seasons="seasons" :clubs="clubs" />
        <SectionPanel :title="t('history.trophies.title')" icon="trophy">
          <p v-if="titles.length === 0" class="py-4 text-center text-xs text-on-surface-variant">
            {{ t('history.trophies.empty') }}
          </p>
          <ul v-else class="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
            <li
              v-for="title in titles"
              :key="`${title.year}_${title.name}`"
              class="flex items-center gap-3 p-3 rounded-lg bg-surface-container"
            >
              <span class="material-symbols-outlined text-3xl text-tertiary">trophy</span>
              <span class="flex flex-col min-w-0">
                <strong class="text-sm text-on-surface truncate">{{ title.name }}</strong>
                <span class="text-xs text-on-surface-variant">
                  {{ title.year }} • {{ clubs.get(title.clubId)?.name ?? title.clubId }}
                </span>
              </span>
            </li>
          </ul>
        </SectionPanel>
      </template>
      <template v-else-if="tab === 'seasons'">
        <p
          v-if="finished.length === 0"
          class="bg-surface-container-low rounded-xl border border-outline-variant/15 p-10 text-center text-sm text-on-surface-variant"
        >
          {{ t('history.season.empty') }}
        </p>
        <div v-else class="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <SeasonCard
            v-for="snapshot in finished"
            :key="snapshot.seasonId"
            :snapshot="snapshot"
            :clubs="clubs"
            :players="players"
          />
        </div>
      </template>
      <JobOffers
        v-else
        :offers="jobOffers"
        :clubs="clubs"
        :league-names="leagueNames"
        :busy="switching"
        @accept="acceptJobOffer"
      />
    </div>
  </PageShell>
</template>

<script setup lang="ts">
import { computed, ref, shallowRef, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import type { Club, Competition, Player } from '@eleven/shared-types'
import {
  currentSeasonCompetitions,
  generateManagerJobOffers,
  hashSeed,
} from '@eleven/simulation-engine'
import KpiTile from '@/components/app/KpiTile.vue'
import PageHeader from '@/components/app/PageHeader.vue'
import SectionPanel from '@/components/app/SectionPanel.vue'
import TabsNav from '@/components/app/TabsNav.vue'
import BaseButton from '@/components/base/BaseButton.vue'
import PageShell from '@/components/base/PageShell.vue'
import CareerTable from '@/components/history/CareerTable.vue'
import JobOffers from '@/components/history/JobOffers.vue'
import SeasonCard from '@/components/history/SeasonCard.vue'
import savesRepo from '@/db/applicationRepos/savesRepo'
import clubsRepo from '@/db/repositories/clubsRepo'
import competitionsRepo from '@/db/repositories/competitionsRepo'
import playersRepo from '@/db/repositories/playersRepo'
import { useCalendarStore } from '@/stores/useCalendarStore'
import { useSaveStore } from '@/stores/useSaveStore'
import { careerSeasons } from '@/utils/careerHistory'
import { errorText } from '@/utils/gameText'

const REPUTATION_PER_TITLE = 3
const TABS = [
  { id: 'career', icon: 'timeline' },
  { id: 'seasons', icon: 'emoji_events' },
  { id: 'jobs', icon: 'work' },
] as const
type TabId = (typeof TABS)[number]['id']

const { t } = useI18n()
const route = useRoute()
const router = useRouter()
const saveStore = useSaveStore()
const calendarStore = useCalendarStore()

const loading = ref(true)
const switching = ref(false)
const error = ref('')
const feedback = ref('')
const clubs = shallowRef(new Map<string, Club>())
const players = shallowRef(new Map<string, Player>())
const competitions = shallowRef<Competition[]>([])

const tabs = computed(() => TABS.map((item) => ({ ...item, label: t(`history.tabs.${item.id}`) })))
const tab = computed<TabId>(() => TABS.find((item) => item.id === route.query.tab)?.id ?? 'career')
function openTab(id: TabId) {
  void router.replace({ query: { ...route.query, tab: id } })
}

const clubId = computed(() => saveStore.currentSave?.playerClubId ?? '')
const finished = computed(() => [...(saveStore.currentSave?.seasons ?? [])].reverse())
const seasons = computed(() =>
  careerSeasons(saveStore.currentSave?.seasons ?? [], competitions.value, clubId.value),
)
const titles = computed(() =>
  seasons.value.flatMap((season) =>
    season.titles.map((name) => ({ name, year: season.year, clubId: season.clubId })),
  ),
)
const bestPosition = computed(() => {
  const positions = seasons.value.flatMap(({ snapshot, position }) =>
    snapshot && position ? [position] : [],
  )
  return positions.length > 0 ? Math.min(...positions) : null
})
const reputation = computed(() =>
  Math.min(
    99,
    (saveStore.playerClub?.reputation ?? 65) + titles.value.length * REPUTATION_PER_TITLE,
  ),
)

const leagueNames = computed(
  () =>
    new Map(
      currentSeasonCompetitions(competitions.value)
        .filter(({ type }) => type === 'league')
        .flatMap(({ clubIds, name }) => clubIds.map((id) => [id, name] as const)),
    ),
)
const jobOffers = computed(() => {
  const save = saveStore.currentSave
  if (!save) return []
  // The same clubs keep calling for the whole month
  const seed = hashSeed(`${save.id}:${save.currentDate.slice(0, 7)}:jobs`)
  return generateManagerJobOffers(clubId.value, reputation.value, [...clubs.value.values()], seed)
})

async function load() {
  if (!clubId.value) return // The save is still opening, or was just closed
  const [allClubs, allPlayers, allCompetitions] = await Promise.all([
    clubsRepo.getAll(),
    playersRepo.getAll(),
    competitionsRepo.getAll(),
  ])
  clubs.value = new Map(allClubs.map((club) => [club.id, club]))
  players.value = new Map(allPlayers.map((player) => [player.id, player]))
  competitions.value = allCompetitions
  loading.value = false
}

async function finishSeason() {
  error.value = ''
  try {
    await calendarStore.advanceToNextSeason()
  } catch (cause) {
    error.value = errorText(cause)
  }
}

async function acceptJobOffer(newClubId: string) {
  const save = saveStore.currentSave
  if (!save) return
  switching.value = true
  error.value = ''
  feedback.value = ''
  try {
    await savesRepo.update(save.id, {
      playerClubId: newClubId,
      updatedAt: new Date().toISOString(),
    })
    await saveStore.loadSave(save.id)
    await calendarStore.loadMatches()
    feedback.value = t('history.tookOver', { club: clubs.value.get(newClubId)?.name ?? newClubId })
  } catch (cause) {
    error.value = errorText(cause)
  } finally {
    switching.value = false
  }
}

// The week or the season can be advanced from the header with this screen open
watch([clubId, () => calendarStore.upcomingMatches], load, { immediate: true })
</script>
