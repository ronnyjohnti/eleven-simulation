import { computed, ref, shallowRef, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import type { Club, Competition, Match, Player } from '@eleven/shared-types'
import { baseCompetitionId, getContinentalSpots, pairLeagueTiers, seasonLabel } from '@eleven/simulation-engine'
import clubsRepo from '@/db/repositories/clubsRepo'
import competitionsRepo from '@/db/repositories/competitionsRepo'
import matchesRepo from '@/db/repositories/matchesRepo'
import playersRepo from '@/db/repositories/playersRepo'
import { useCalendarStore } from '@/stores/useCalendarStore'
import { useSaveStore } from '@/stores/useSaveStore'
import { cupRounds } from '@/utils/fixtures'
import { cupPhaseLabel } from '@/utils/gameText'

export interface StandingZones {
  promotion: number
  relegation: number
  continental: number
}

const queryText = (value: unknown) => (typeof value === 'string' ? value : '')

/** Everything the competitions screen shows. The chosen edition lives in the address. */
export function useCompetitionCenter() {
  const { t } = useI18n()
  const route = useRoute()
  const router = useRouter()
  const saveStore = useSaveStore()
  const calendarStore = useCalendarStore()

  const loading = ref(true)
  const editions = ref<Competition[]>([])
  const clubs = ref<Record<string, Club>>({})
  const players = shallowRef(new Map<string, Player>())
  const matches = shallowRef<Match[]>([])

  const ownClubId = computed(() => saveStore.currentSave?.playerClubId ?? '')

  /** Latest edition of each competition, the ones of the managed club first. */
  const competitions = computed(() => {
    const latest = new Map<string, Competition>()
    for (const edition of editions.value) {
      const id = baseCompetitionId(edition.id)
      const known = latest.get(id)
      if (!known || edition.seasonId > known.seasonId) latest.set(id, edition)
    }
    const isOwn = (item: Competition) => Number(item.clubIds.includes(ownClubId.value))
    const isLeague = (item: Competition) => Number(item.type === 'league')
    return [...latest.values()].sort((a, b) => isOwn(b) - isOwn(a) || isLeague(b) - isLeague(a))
  })

  const competition = computed(() => {
    const id = queryText(route.query.id)
    const latest =
      competitions.value.find((item) => baseCompetitionId(item.id) === id) ?? competitions.value[0]
    if (!latest) return null
    const season = queryText(route.query.season)
    return (
      editions.value.find(
        (item) =>
          item.seasonId === season && baseCompetitionId(item.id) === baseCompetitionId(latest.id),
      ) ?? latest
    )
  })

  const seasons = computed(() => {
    const id = baseCompetitionId(competition.value?.id ?? '')
    return editions.value
      .filter((item) => baseCompetitionId(item.id) === id)
      .map((item) => ({ id: item.seasonId, label: seasonLabel(item) }))
      .sort((a, b) => b.id.localeCompare(a.id))
  })

  /** Only the places that really change something at the end of the season. */
  const zones = computed<StandingZones>(() => {
    const current = competition.value
    const seasonLeagues = editions.value.filter(
      (item) => item.type === 'league' && item.seasonId === current?.seasonId,
    )
    const pairs = pairLeagueTiers(seasonLeagues)
    return {
      promotion: pairs.find((pair) => pair.lower.id === current?.id)?.spots ?? 0,
      relegation: pairs.find((pair) => pair.upper.id === current?.id)?.spots ?? 0,
      continental: current ? getContinentalSpots(current) : 0,
    }
  })

  const cupStages = computed(() =>
    competition.value?.type === 'cup' ? cupRounds(competition.value, matches.value) : [],
  )

  function roundLabel(round: number, matchday?: number): string {
    return competition.value?.type === 'cup'
      ? cupPhaseLabel(competition.value, round, matchday)
      : t('calendar.round', { n: round })
  }

  function updateQuery(changes: Record<string, string | undefined>) {
    void router.replace({ query: { ...route.query, ...changes } })
  }
  const selectCompetition = (item: Competition) =>
    updateQuery({ id: baseCompetitionId(item.id), season: undefined })
  const selectSeason = (season: string) => updateQuery({ season })

  async function loadWorld() {
    const [allCompetitions, allClubs, allPlayers] = await Promise.all([
      competitionsRepo.getAll(),
      clubsRepo.getAll(),
      playersRepo.getAll(),
    ])
    clubs.value = Object.fromEntries(allClubs.map((club) => [club.id, club]))
    players.value = new Map(allPlayers.map((player) => [player.id, player]))
    editions.value = allCompetitions
    if (allCompetitions.length === 0) loading.value = false
  }

  async function loadMatches() {
    const id = competition.value?.id
    if (!id) return
    const loaded = await matchesRepo.getByCompetitionIdWithDetails(id)
    if (competition.value?.id !== id) return
    matches.value = loaded
    loading.value = false
  }

  watch(() => calendarStore.upcomingMatches, loadWorld, { immediate: true })
  watch(competition, loadMatches, { immediate: true })

  return {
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
  }
}
