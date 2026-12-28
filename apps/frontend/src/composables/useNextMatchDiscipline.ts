import { computed, ref, watch } from 'vue'
import type { Competition, Player } from '@eleven/shared-types'
import { foreignerRule, getDisciplineRules, getSuspension, isOneYellowFromBan } from '@eleven/simulation-engine'
import competitionsRepo from '@/db/repositories/competitionsRepo'
import { useCalendarStore } from '@/stores/useCalendarStore'
import { useSaveStore } from '@/stores/useSaveStore'

/** Suspensions that matter for the managed club's next match, in that match's competition. */
export function useNextMatchDiscipline() {
  const calendarStore = useCalendarStore()
  const saveStore = useSaveStore()
  const competition = ref<Competition>()

  const nextMatch = computed(() => {
    const clubId = saveStore.currentSave?.playerClubId
    return calendarStore.upcomingMatches.find(
      (match) => match.homeClubId === clubId || match.awayClubId === clubId,
    )
  })

  watch(
    () => nextMatch.value?.competitionId,
    async (competitionId) => {
      competition.value = undefined
      if (!competitionId) return
      const loaded = await competitionsRepo.getById(competitionId)
      if (nextMatch.value?.competitionId === competitionId) competition.value = loaded
    },
    { immediate: true },
  )

  function suspensionOf(player: Player): number {
    return nextMatch.value ? getSuspension(player, nextMatch.value.competitionId) : 0
  }

  function yellowCardsOf(player: Player): number {
    return player.discipline?.[nextMatch.value?.competitionId ?? '']?.yellowCards ?? 0
  }

  function isAtRisk(player: Player): boolean {
    if (!nextMatch.value) return false
    const { competitionId, round } = nextMatch.value
    const rules = getDisciplineRules(competitionId, competition.value)
    return isOneYellowFromBan(player, competitionId, round, rules)
  }

  function isUnavailable(player: Player): boolean {
    return (player.injuryMatchesRemaining ?? 0) > 0 || suspensionOf(player) > 0
  }

  /** How many foreigners the club may take to the next match, when there is a limit. */
  const nextForeignerRule = computed(() =>
    foreignerRule(competition.value, saveStore.playerClub?.countryCode),
  )

  return { nextForeignerRule, suspensionOf, yellowCardsOf, isAtRisk, isUnavailable }
}
