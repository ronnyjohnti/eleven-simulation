import { computed, ref, shallowRef, watch } from 'vue'
import type { BroadcastDeal, Club, Competition, Match, Player, Sponsorship } from '@eleven/shared-types'
import {
  economyContext,
  evaluateBoardConfidence,
  getActiveClauses,
  leagueOfClub,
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

  const league = computed(() => club.value && leagueOfClub(club.value, competitions.value))
  const leagueClubs = computed(() => {
    const ids = new Set(league.value?.clubIds)
    return clubs.value.filter(({ id }) => ids.has(id))
  })
  const weeklyIncome = computed(() =>
    (projection.value?.lines ?? []).reduce((sum, { amount }) => sum + Math.max(0, amount), 0),
  )

  const board = computed(() => {
    if (!club.value) return null
    const total = league.value?.clubIds.length ?? 20
    const index = (league.value?.standings ?? []).findIndex((row) => row.clubId === clubId.value)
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
  const signBroadcast = (offer: BroadcastDeal) => run(() =>
    financeStore.signBroadcast(
      offer,
      economyContext(
        {
          saveId: saveStore.currentSave?.id ?? '',
          managedClubId: clubId.value,
          date: date.value,
        },
        competitions.value,
        clubs.value,
      ),
    ),
  )
  const payDebt = (index: number, amount: number) =>
    run(() => financeStore.payBankDebt(index, amount, date.value))
  const borrow = (amount: number, months: number) =>
    run(() => financeStore.borrow(amount, months, weeklyIncome.value, date.value))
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
    league,
    leagueClubs,
    weeklyIncome,
    signBroadcast,
    payDebt,
    borrow,
    signSponsor,
    expandStadium,
    upgradeAcademy,
    improveTrainingCenter,
  }
}
