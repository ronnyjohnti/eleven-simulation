import { defineStore } from 'pinia'
import { ref, computed, toRaw } from 'vue'
import type Dexie from 'dexie'
import type { Table } from 'dexie'
import type {
  BroadcastDeal,
  Club,
  ClubFinances,
  FinanceEntry,
  Sponsorship,
  TransferBanStatus,
  TransferObligation,
  Venue,
} from '@eleven/shared-types'
import {
  getClubTransferBan,
  isVenueOf,
  mayUseVenue,
  getObligationOverdueTotal,
  getObligationRemainingTotal,
  payDebt,
  signBroadcastDeal,
  signSponsorDeal,
  takeLoan,
  upgradeStadium,
  upgradeTrainingCenter,
  upgradeYouthAcademy,
  withAgreedRents,
  withVenues,
  withWeeklyDeals,
  type EconomyContext,
} from '@eleven/simulation-engine'
import { useActiveDb } from '@/composables/useActiveDb'
import { errorText } from '@/utils/gameText'
import { useSaveStore } from './useSaveStore'

type SaveDatabase = Dexie & {
  clubs: Table<Club, string>
  transfer_obligations: Table<TransferObligation, string>
  venues: Table<Venue, string>
}
type FinanceEntryWithId = FinanceEntry & { id: string }

export const useFinanceStore = defineStore('finance', () => {
  const club = ref<Club | null>(null)
  const finances = ref<ClubFinances | null>(null)
  const obligations = ref<TransferObligation[]>([])
  const loadedClubId = ref<string | null>(null)
  const isLoading = ref(false)
  const error = ref('')
  const { activeDb } = useActiveDb()

  const balance = computed(() => finances.value?.balance ?? 0)
  const entries = computed<FinanceEntryWithId[]>(() => {
    if (!finances.value) return []
    return [
      ...finances.value.revenues.map((entry, index) => ({
        ...entry,
        id: `revenue_${entry.date}_${entry.category}_${index}`,
      })),
      ...finances.value.expenses.map((entry, index) => ({
        ...entry,
        amount: -entry.amount,
        id: `expense_${entry.date}_${entry.category}_${index}`,
      })),
    ].sort((a, b) => Date.parse(a.date) - Date.parse(b.date))
  })

  const payableObligations = computed(() =>
    obligations.value.filter(
      (obl) => obl.debtorClubId === loadedClubId.value && obl.status !== 'settled',
    ),
  )

  const receivableObligations = computed(() =>
    obligations.value.filter(
      (obl) => obl.creditorClubId === loadedClubId.value && obl.status !== 'settled',
    ),
  )

  const totalTransferDebt = computed(() =>
    payableObligations.value.reduce((sum, obl) => sum + getObligationRemainingTotal(obl), 0),
  )

  const totalOverdueDebt = computed(() => {
    const saveStore = useSaveStore()
    const currentDate = saveStore.currentSave?.currentDate ?? new Date().toISOString()
    return payableObligations.value.reduce(
      (sum, obl) => sum + getObligationOverdueTotal(obl, currentDate),
      0,
    )
  })

  const transferBan = computed<TransferBanStatus>(() =>
    loadedClubId.value
      ? getClubTransferBan(obligations.value, loadedClubId.value)
      : { active: false },
  )

  async function loadFinances(clubId?: string): Promise<void> {
    isLoading.value = true
    error.value = ''
    try {
      if (!clubId) throw new Error('No club selected for finance overview')
      const db = activeDb.value as SaveDatabase | null
      if (!db) throw new Error('No active save is available')
      const [loadedClub, allObligations] = await Promise.all([
        db.clubs.get(clubId),
        db.transfer_obligations.toArray(),
      ])
      if (!loadedClub) throw new Error(`Club "${clubId}" was not found`)
      loadedClubId.value = clubId
      club.value = structuredClone(loadedClub)
      finances.value = structuredClone(loadedClub.finances)
      obligations.value = allObligations.filter(
        (obl) => obl.debtorClubId === clubId || obl.creditorClubId === clubId,
      )
    } catch (cause) {
      error.value = errorText(cause)
    } finally {
      isLoading.value = false
    }
  }

  async function persistClubUpdate(updatedClub: Club): Promise<void> {
    const db = activeDb.value as SaveDatabase | null
    if (!db) throw new Error('No active save is available')
    const rawClub = JSON.parse(JSON.stringify(toRaw(updatedClub))) as Club
    await db.clubs.put(rawClub)
    club.value = JSON.parse(JSON.stringify(rawClub))
    finances.value = JSON.parse(JSON.stringify(rawClub.finances))
    const saveStore = useSaveStore()
    if (saveStore.playerClub?.id === rawClub.id) {
      saveStore.playerClub = JSON.parse(JSON.stringify(rawClub))
    }
  }

  async function expandStadium(seatsToAdd: number, currentDate: string): Promise<void> {
    if (!club.value) throw new Error('No club loaded')
    const rawCurrentClub = JSON.parse(JSON.stringify(toRaw(club.value))) as Club
    const updated = upgradeStadium(rawCurrentClub, seatsToAdd, currentDate)
    await persistClubUpdate(updated)
    await updateVenues((venues) => {
      const venue = venues.find(({ id }) => id === updated.stadiumId)
      if (venue) venue.capacity = updated.stadium.capacity
    })
  }

  /** Changes stadiums or who plays in them, and with that the books of every club involved. */
  async function updateVenues(change: (venues: Venue[], clubs: Club[]) => void): Promise<void> {
    const db = activeDb.value as SaveDatabase | null
    const clubId = loadedClubId.value
    if (!db || !clubId) throw new Error('No club loaded')
    const updated = await db.transaction('rw', [db.clubs, db.venues], async () => {
      const [venues, clubs] = await Promise.all([db.venues.toArray(), db.clubs.toArray()])
      const before = structuredClone({ venues, clubs })
      change(venues, clubs)
      const settled = withVenues(withAgreedRents(before, clubs, venues), venues)
      await db.venues.bulkPut(venues)
      await db.clubs.bulkPut(settled)
      return settled.find(({ id }) => id === clubId)
    })
    if (updated) await persistClubUpdate(updated)
  }

  const clubIn = (clubs: Club[], id: string | null) => clubs.find((item) => item.id === id)

  /** The managed club starts to play in another stadium, its own or a rented one. */
  const moveToVenue = (venueId: string) =>
    updateVenues((venues, clubs) => {
      const venue = venues.find(({ id }) => id === venueId)
      const own = clubIn(clubs, loadedClubId.value)
      if (own && venue && mayUseVenue(venue, own.id)) own.stadiumId = venueId
    })

  const rentVenueTo = (venueId: string, tenantId: string) =>
    updateVenues((_, clubs) => {
      const tenant = clubIn(clubs, tenantId)
      if (tenant) tenant.stadiumId = venueId
    })

  /** The tenant goes back to a stadium of its own. */
  const endVenueRent = (tenantId: string) =>
    updateVenues((venues, clubs) => {
      const tenant = clubIn(clubs, tenantId)
      const home = venues.find((venue) => isVenueOf(venue, tenantId))
      if (tenant && home) tenant.stadiumId = home.id
    })

  const setVenueRent = (venueId: string, yearlyRent: number) =>
    updateVenues((venues) => {
      const venue = venues.find(({ id }) => id === venueId)
      if (venue) venue.yearlyRent = yearlyRent
    })

  async function upgradeAcademy(currentDate: string): Promise<void> {
    if (!club.value) throw new Error('No club loaded')
    const rawCurrentClub = JSON.parse(JSON.stringify(toRaw(club.value))) as Club
    const updated = upgradeYouthAcademy(rawCurrentClub, currentDate)
    await persistClubUpdate(updated)
  }

  async function improveTrainingCenter(currentDate: string): Promise<void> {
    if (!club.value) throw new Error('No club loaded')
    const rawCurrentClub = JSON.parse(JSON.stringify(toRaw(club.value))) as Club
    await persistClubUpdate(upgradeTrainingCenter(rawCurrentClub, currentDate))
  }

  async function signSponsor(offer: Sponsorship, currentDate: string): Promise<void> {
    if (!club.value) throw new Error('No club loaded')
    const rawCurrentClub = JSON.parse(JSON.stringify(toRaw(club.value))) as Club
    const rawOffer = JSON.parse(JSON.stringify(toRaw(offer))) as Sponsorship
    const updated = signSponsorDeal(rawCurrentClub, rawOffer, currentDate)
    await persistClubUpdate(updated)
  }

  /** The managed club without the proxies of Vue, to be changed by the engine. */
  function plainClub(): Club {
    if (!club.value) throw new Error('No club loaded')
    return JSON.parse(JSON.stringify(toRaw(club.value))) as Club
  }

  const signBroadcast = (offer: BroadcastDeal, context: EconomyContext) =>
    persistClubUpdate(withWeeklyDeals(signBroadcastDeal(plainClub(), { ...toRaw(offer) }), context))
  const borrow = (amount: number, months: number, weeklyIncome: number, currentDate: string) =>
    persistClubUpdate(takeLoan(plainClub(), amount, months, weeklyIncome, currentDate))
  const payBankDebt = (index: number, amount: number, currentDate: string) =>
    persistClubUpdate(payDebt(plainClub(), index, amount, currentDate))

  return {
    club,
    finances,
    obligations,
    payableObligations,
    receivableObligations,
    totalTransferDebt,
    totalOverdueDebt,
    transferBan,
    balance,
    entries,
    isLoading,
    error,
    loadFinances,
    expandStadium,
    moveToVenue,
    rentVenueTo,
    endVenueRent,
    setVenueRent,
    upgradeAcademy,
    improveTrainingCenter,
    signSponsor,
    signBroadcast,
    borrow,
    payBankDebt,
  }
})
