<template>
  <p v-if="loading" class="p-12 text-center text-sm text-on-surface-variant">
    {{ t('common.loading') }}
  </p>
  <p
    v-else-if="matches.length === 0"
    class="p-12 text-center text-sm text-on-surface-variant bg-surface-container-low rounded-xl border border-outline-variant/15"
  >
    {{ t('calendar.noMatches') }}
  </p>
  <div v-else class="flex flex-col gap-5">
    <ClubSeasonSummary :club-id="clubId" :matches="countedMatches" :clubs="clubs" />

    <div class="flex flex-wrap items-center justify-between gap-3">
      <div class="flex flex-wrap items-center gap-2">
        <button
          v-for="option in competitionOptions"
          :key="option.id"
          type="button"
          :aria-pressed="competitionId === option.id"
          class="px-3 py-1.5 rounded-lg text-xs font-label-md transition-colors cursor-pointer"
          :class="toggleClass(competitionId === option.id)"
          @click="competitionId = option.id"
        >
          {{ option.name }}
        </button>
        <span class="w-px h-5 bg-outline-variant/40 mx-1" />
        <button
          v-for="option in VENUES"
          :key="option"
          type="button"
          :aria-pressed="venue === option"
          class="px-3 py-1.5 rounded-lg text-xs font-label-md transition-colors cursor-pointer"
          :class="toggleClass(venue === option)"
          @click="venue = option"
        >
          {{ t(`calendar.venues.${option}`) }}
        </button>
      </div>

      <div class="flex items-center gap-2">
        <select
          v-if="seasons.length > 1"
          v-model="season"
          :aria-label="t('calendar.selectSeason')"
          class="px-3 py-1.5 rounded-lg bg-surface-container-high border border-outline-variant/30 text-on-surface text-xs"
        >
          <option v-for="item in seasons" :key="item" :value="item">
            {{ t('competitions.season', { season: seasonLabels[item] ?? item }) }}
          </option>
        </select>
        <button
          v-for="option in LAYOUTS"
          :key="option.id"
          type="button"
          :aria-pressed="layout === option.id"
          class="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-label-md transition-colors cursor-pointer"
          :class="toggleClass(layout === option.id)"
          @click="layout = option.id"
        >
          <span class="material-symbols-outlined text-[16px]">{{ option.icon }}</span>
          {{ t(`calendar.layouts.${option.id}`) }}
        </button>
      </div>
    </div>

    <component
      :is="layout === 'list' ? ClubFixtureList : ClubMonthGrid"
      :key="season"
      :club-id="clubId"
      :matches="filteredMatches"
      :clubs="clubs"
      :competition-name="competitionName"
      :round-label="roundLabel"
      :current-date="currentDate"
      @select="openMatch"
    />

    <MatchDetailsModal
      v-if="selectedMatch"
      :match="selectedMatch"
      :clubs="clubs"
      :subtitle="matchSubtitle(selectedMatch)"
      @close="selectedMatch = null"
    />
  </div>
</template>

<script setup lang="ts">
import { computed, ref, toRef, watch } from 'vue'
import { useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import type { Match } from '@eleven/shared-types'
import { isFriendly } from '@eleven/simulation-engine'
import { useScreenState } from '@/composables/useScreenState'
import { useClubCalendar } from '@/composables/useClubCalendar'
import { useSaveStore } from '@/stores/useSaveStore'
import { isHomeClub } from '@/utils/fixtures'
import { formatGameDate } from '@/utils/gameText'
import ClubFixtureList from './ClubFixtureList.vue'
import ClubMonthGrid from './ClubMonthGrid.vue'
import ClubSeasonSummary from './ClubSeasonSummary.vue'
import MatchDetailsModal from '@/components/fixtures/MatchDetailsModal.vue'

const VENUES = ['all', 'home', 'away'] as const
const LAYOUTS = [
  { id: 'month', icon: 'calendar_view_month' },
  { id: 'list', icon: 'view_list' },
] as const

const props = defineProps<{ clubId: string }>()

const { t } = useI18n()
const router = useRouter()
const saveStore = useSaveStore()
const { loading, clubs, competitionName, matches, season, seasons, seasonLabels, seasonCompetitions, roundLabel } =
  useClubCalendar(toRef(props, 'clubId'))

const competitionId = useScreenState(`calendar.competition.${props.clubId}`, () => '')
const venue = useScreenState<(typeof VENUES)[number]>('calendar.venue', () => 'all')
const layout = useScreenState<(typeof LAYOUTS)[number]['id']>('calendar.layout', () => 'month')
const selectedMatch = ref<Match | null>(null)

const currentDate = computed(() => saveStore.currentSave?.currentDate ?? '')
const competitionOptions = computed(() => [
  { id: '', name: t('calendar.allCompetitions') },
  ...seasonCompetitions.value.map(({ id, name }) => ({ id, name })),
])
const filteredMatches = computed(() =>
  matches.value.filter(
    (match) =>
      (!competitionId.value || match.competitionId === competitionId.value) &&
      (venue.value === 'all' || isHomeClub(match, props.clubId) === (venue.value === 'home')),
  ),
)

/** Friendlies only count in the numbers of the season when they are what is being looked at. */
const countedMatches = computed(() =>
  competitionId.value
    ? filteredMatches.value
    : filteredMatches.value.filter((match) => match.status !== 'simulated' || !isFriendly(match)),
)

// The chosen competition may not exist in another season or for another club
watch(competitionOptions, (options) => {
  if (!options.some((option) => option.id === competitionId.value)) competitionId.value = ''
})

function toggleClass(active: boolean): string {
  return active
    ? 'bg-primary text-on-primary'
    : 'bg-surface-container-high text-on-surface-variant hover:text-on-surface'
}

function matchSubtitle(match: Match): string {
  return [competitionName(match), roundLabel(match), formatGameDate(match.date)].filter(Boolean).join(' • ')
}

function openMatch(match: Match) {
  if (match.status === 'live') void router.push({ name: 'match', params: { id: match.id } })
  else if (match.status === 'simulated') selectedMatch.value = match
}
</script>
