import { computed, ref, watch, type Ref } from 'vue'
import { useI18n } from 'vue-i18n'
import type { Club, Competition, Match } from '@eleven/shared-types'
import clubsRepo from '@/db/repositories/clubsRepo'
import competitionsRepo from '@/db/repositories/competitionsRepo'
import matchesRepo from '@/db/repositories/matchesRepo'
import { useCalendarStore } from '@/stores/useCalendarStore'
import { cupRounds, sortByDate } from '@/utils/fixtures'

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

  const seasons = computed(() =>
    [
      ...new Set(
        allMatches.value.flatMap((m) => competitions.value[m.competitionId]?.seasonId ?? []),
      ),
    ].sort((a, b) => b.localeCompare(a)),
  )
  const matches = computed(() =>
    sortByDate(
      allMatches.value.filter(
        (match) => competitions.value[match.competitionId]?.seasonId === season.value,
      ),
    ),
  )
  const seasonCompetitions = computed(() =>
    [...new Set(matches.value.map((match) => match.competitionId))].flatMap(
      (id) => competitions.value[id] ?? [],
    ),
  )

  function roundLabel(match: Match): string {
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
      for (const round of cupRounds(cup, await matchesRepo.getByCompetitionId(cup.id))) {
        const label = t(`competitions.stages.${round.stage}`, { n: round.number })
        for (const match of round.matches) labels[match.id] = label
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
    seasonCompetitions,
    roundLabel,
  }
}
