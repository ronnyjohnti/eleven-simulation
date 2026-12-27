import { computed, ref, shallowRef, watch } from 'vue'
import type { Club, Competition, Match, Player, Sponsorship } from '@eleven/shared-types'
import {
  currentSeasonCompetitions,
  evaluateBoardConfidence,
  getActiveClauses,
  MAX_FINANCE_ENTRIES_HISTORY,
  toCareerDateKey,
} from '@eleven/simulation-engine'
import clubsRepo from '@/db/repositories/clubsRepo'
import competitionsRepo from '@/db/repositories/competitionsRepo'
import matchesRepo from '@/db/repositories/matchesRepo'
import playersRepo from '@/db/repositories/playersRepo'
import { useCalendarStore } from '@/stores/useCalendarStore'
import { useFinanceStore } from '@/stores/useFinanceStore'
import { useSaveStore } from '@/stores/useSaveStore'
import { useStaffStore } from '@/stores/useStaffStore'
import { useTransferStore } from '@/stores/useTransferStore'
import { completeEntries, projectFinances } from '@/utils/finances'
import { errorText } from '@/utils/gameText'

/** The managed club, its money and its facilities, and what can be done with them. */
export function useClubFinances() {
  const financeStore = useFinanceStore()
  const saveStore = useSaveStore()
  const staffStore = useStaffStore()
  const calendarStore = useCalendarStore()
  const transferStore = useTransferStore()

  const loading = ref(true)
  const clubs = shallowRef<Club[]>([])
  const allPlayers = shallowRef<Player[]>([])
  const matches = shallowRef<Match[]>([])
  const competitions = shallowRef<Competition[]>([])
  const busy = ref(false)
  const actionError = ref('')

  const clubId = computed(() => saveStore.currentSave?.playerClubId ?? '')
  const date = computed(() => toCareerDateKey(saveStore.currentSave?.currentDate ?? new Date().toISOString()))
  const club = computed(() => financeStore.club)
  const squad = computed(() => allPlayers.value.filter((player) => player.clubId === clubId.value))
  const clubNames = computed(() => new Map(clubs.value.map((item) => [item.id, item.name])))
  const playerNames = computed(() => new Map(allPlayers.value.map((item) => [item.id, item.name])))
  const entries = computed(() => completeEntries(financeStore.entries, MAX_FINANCE_ENTRIES_HISTORY))

  const projection = computed(() =>
    club.value
      ? projectFinances({
          club: club.value,
          players: squad.value,
          matches: matches.value,
          obligations: financeStore.obligations,
          staffWages: staffStore.wages,
          date: date.value,
        })
      : null,
  )

  const clauses = computed(() =>
    getActiveClauses(
      transferStore.offers,
      allPlayers.value,
      financeStore.obligations,
      date.value,
    ),
  )

  const board = computed(() => {
    if (!club.value) return null
    const league = currentSeasonCompetitions(competitions.value).find(
      (item) => item.type === 'league' && item.clubIds.includes(clubId.value),
    )
    const total = league?.clubIds.length ?? 20
    const index = (league?.standings ?? []).findIndex((row) => row.clubId === clubId.value)
    const position = index >= 0 ? index + 1 : Math.ceil(total / 2)
    return { ...evaluateBoardConfidence(club.value, position, total), position, total }
  })

  async function load() {
    if (!clubId.value) return // The save is still opening, or was just closed
    const [, loadedClubs, loadedPlayers, loadedMatches, loadedCompetitions] = await Promise.all([
      financeStore.loadFinances(clubId.value),
      clubsRepo.getAll(),
      playersRepo.getAll(),
      matchesRepo.getAll(),
      competitionsRepo.getAll(),
      staffStore.loadStaff(),
      transferStore.loadTransferData(clubId.value),
    ])
    clubs.value = loadedClubs
    allPlayers.value = loadedPlayers
    matches.value = loadedMatches
    competitions.value = loadedCompetitions
    loading.value = false
  }

  async function run(action: () => Promise<void>) {
    busy.value = true
    actionError.value = ''
    try {
      await action()
    } catch (cause) {
      actionError.value = errorText(cause)
    } finally {
      busy.value = false
    }
  }

  const signSponsor = (offer: Sponsorship) =>
    run(() => financeStore.signSponsor(offer, date.value))
  const expandStadium = (seats: number) => run(() => financeStore.expandStadium(seats, date.value))
  const upgradeAcademy = () => run(() => financeStore.upgradeAcademy(date.value))
  const improveTrainingCenter = () => run(() => financeStore.improveTrainingCenter(date.value))

  // The week can be advanced from the header with this screen open
  watch([clubId, () => calendarStore.upcomingMatches], load, { immediate: true })

  return {
    loading,
    busy,
    actionError,
    clubId,
    clubs,
    allPlayers,
    competitions,
    reload: load,
    date,
    club,
    squad,
    clubNames,
    playerNames,
    entries,
    projection,
    clauses,
    board,
    signSponsor,
    expandStadium,
    upgradeAcademy,
    improveTrainingCenter,
  }
}
