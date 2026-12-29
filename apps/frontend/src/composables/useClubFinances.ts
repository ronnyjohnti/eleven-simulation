import { computed, ref, shallowRef, watch } from 'vue'
import type { BroadcastDeal, Club, Competition, Player, Sponsorship, Venue } from '@eleven/shared-types'
import {
  economyContext,
  boardOf,
  boardStatus,
  evaluateBoardConfidence,
  getActiveClauses,
  leagueOfClub,
  MAX_FINANCE_ENTRIES_HISTORY,
  playersOnPayroll,
  toCareerDateKey,
} from '@eleven/simulation-engine'
import clubsRepo from '@/db/repositories/clubsRepo'
import competitionsRepo from '@/db/repositories/competitionsRepo'
import venuesRepo from '@/db/repositories/venuesRepo'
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
  const competitions = shallowRef<Competition[]>([])
  const venues = shallowRef<Venue[]>([])
  const busy = ref(false)
  const actionError = ref('')

  const clubId = computed(() => saveStore.currentSave?.playerClubId ?? '')
  const date = computed(() => toCareerDateKey(saveStore.currentSave?.currentDate ?? new Date().toISOString()))
  const club = computed(() => financeStore.club)
  const squad = computed(() => allPlayers.value.filter((player) => player.clubId === clubId.value))
  const payroll = computed(() => playersOnPayroll(allPlayers.value, clubId.value))
  const clubNames = computed(() => new Map(clubs.value.map((item) => [item.id, item.name])))
  const playerNames = computed(() => new Map(allPlayers.value.map((item) => [item.id, item.name])))
  const entries = computed(() => completeEntries(financeStore.entries, MAX_FINANCE_ENTRIES_HISTORY))

  const projection = computed(() =>
    club.value
      ? projectFinances({
          club: club.value,
          players: payroll.value,
          matches: calendarStore.upcomingMatches,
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
    const report = evaluateBoardConfidence(club.value, position, total)
    // The trust that the weeks built; the table alone only gives the direction
    const { confidence } = boardOf(saveStore.currentSave?.manager ?? {}, clubId.value)
    return { ...report, confidence, status: boardStatus(confidence), position, total }
  })

  async function load() {
    if (!clubId.value) return // The save is still opening, or was just closed
    const [, loadedClubs, loadedPlayers, loadedCompetitions, loadedVenues] = await Promise.all([
      financeStore.loadFinances(clubId.value),
      clubsRepo.getAll(),
      playersRepo.getAll(),
      competitionsRepo.getAll(),
      venuesRepo.getAll(),
      staffStore.loadStaff(),
      calendarStore.loadMatches(),
      transferStore.loadTransferData(clubId.value),
    ])
    clubs.value = loadedClubs
    allPlayers.value = loadedPlayers
    competitions.value = loadedCompetitions
    venues.value = loadedVenues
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
          ...(saveStore.currentSave?.companies
            ? { companies: saveStore.currentSave.companies }
            : {}),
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
  /** Stadiums change the books of other clubs too, so everything is read again. */
  const changeVenues = (action: () => Promise<void>) =>
    run(async () => {
      await action()
      await load()
    })
  const expandStadium = (seats: number) => changeVenues(() => financeStore.expandStadium(seats, date.value))
  const moveToVenue = (id: string) => changeVenues(() => financeStore.moveToVenue(id))
  const rentVenueTo = (id: string, tenantId: string) =>
    changeVenues(() => financeStore.rentVenueTo(id, tenantId))
  const endVenueRent = (tenantId: string) =>
    changeVenues(() => financeStore.endVenueRent(tenantId))
  const setVenueRent = (id: string, rent: number) =>
    changeVenues(() => financeStore.setVenueRent(id, rent))
  const upgradeAcademy = () => run(() => financeStore.upgradeAcademy(date.value))
  const improveTrainingCenter = () => run(() => financeStore.improveTrainingCenter(date.value))

  // The week can be advanced from the header with this screen open. The matches themselves are
  // read by `load`, so watching them would load everything again without end
  watch([clubId, date], load, { immediate: true })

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
    payroll,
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
    venues,
    moveToVenue,
    rentVenueTo,
    endVenueRent,
    setVenueRent,
    upgradeAcademy,
    improveTrainingCenter,
  }
}
