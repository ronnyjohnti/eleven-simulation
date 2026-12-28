import { computed, ref, watch, type Ref } from 'vue'
import { useI18n } from 'vue-i18n'
import type { Club, Competition, Match } from '@eleven/shared-types'
import { isFriendly, seasonLabel } from '@eleven/simulation-engine'
import clubsRepo from '@/db/repositories/clubsRepo'
import competitionsRepo from '@/db/repositories/competitionsRepo'
import matchesRepo from '@/db/repositories/matchesRepo'
import { useCalendarStore } from '@/stores/useCalendarStore'
import { sortByDate } from '@/utils/fixtures'
import { cupPhaseLabel } from '@/utils/gameText'

/** Matches of any club, in every competition of the chosen season. */
export function useClubCalendar(clubId: Ref<string>) {
  const { t } = useI18n()
  const calendarStore = useCalendarStore()

  const loading = ref(true)
  const clubs = ref<Record<string, Club>>({})
  const allMatches = ref<Match[]>([])
  const competitions = ref<Record<string, Competition>>({})
  const cupRoundLabels = ref<Record<string, string>>({})
  const season = ref('')

  const seasonOf = (match: Match) =>
    competitions.value[match.competitionId]?.seasonId ?? match.seasonId
  const competitionName = (match: Match) =>
    isFriendly(match) ? t('calendar.friendly') : (competitions.value[match.competitionId]?.name ?? '')

  const seasons = computed(() =>
    [
      ...new Set(
        allMatches.value.flatMap((match) => seasonOf(match) ?? []),
      ),
    ].sort((a, b) => b.localeCompare(a)),
  )
  /** Named after the league, whose season may pass from one year to the next. */
  const seasonLabels = computed(() =>
    Object.fromEntries(
      seasons.value.map((id) => {
        const league = allMatches.value
          .map((match) => competitions.value[match.competitionId])
          .find((item) => item?.type === 'league' && item.seasonId === id)
        return [id, league ? seasonLabel(league) : id]
      }),
    ),
  )
  const matches = computed(() =>
    sortByDate(
      allMatches.value.filter(
        (match) => seasonOf(match) === season.value,
      ),
    ),
  )
  const seasonCompetitions = computed(() =>
    [
      ...new Map(
        matches.value.map((match) => [
          match.competitionId,
          { id: match.competitionId, name: competitionName(match) },
        ]),
      ).values(),
    ].filter(({ name }) => name),
  )

  function roundLabel(match: Match): string {
    if (isFriendly(match)) return ''
    return cupRoundLabels.value[match.id] ?? t('calendar.round', { n: match.round })
  }

  async function load() {
    const requested = clubId.value
    const [clubMatches, allCompetitions, allClubs] = await Promise.all([
      matchesRepo.getByClubId(requested),
      competitionsRepo.getAll(),
      clubsRepo.getAll(),
    ])
    const playedIds = new Set(clubMatches.map((match) => match.competitionId))
    const cups = allCompetitions.filter((item) => item.type === 'cup' && playedIds.has(item.id))
    const labels: Record<string, string> = {}
    for (const cup of cups) {
      for (const match of clubMatches.filter((item) => item.competitionId === cup.id)) {
        labels[match.id] = cupPhaseLabel(cup, match.round, match.matchday)
      }
    }
    if (requested !== clubId.value) return

    clubs.value = Object.fromEntries(allClubs.map((club) => [club.id, club]))
    competitions.value = Object.fromEntries(allCompetitions.map((item) => [item.id, item]))
    allMatches.value = clubMatches
    cupRoundLabels.value = labels
    if (!seasons.value.includes(season.value)) season.value = seasons.value[0] ?? ''
    loading.value = false
  }

  watch([clubId, () => calendarStore.upcomingMatches], load, { immediate: true })

  return {
    loading,
    clubs,
    competitions,
    matches,
    season,
    seasons,
    seasonLabels,
    seasonCompetitions,
    competitionName,
    roundLabel,
  }
}
