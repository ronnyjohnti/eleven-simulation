import 'fake-indexeddb/auto'
import Dexie from 'dexie'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import type {
  Club,
  Competition,
  Player,
  Save,
  TransferObligation,
  TransferOffer,
} from '@eleven/shared-types'
import { useActiveDb } from '@/composables/useActiveDb'
import { useCalendarStore } from './useCalendarStore'
import { useSaveStore } from './useSaveStore'
import { useTransferStore } from './useTransferStore'
import savesRepo from '@/db/applicationRepos/savesRepo'

vi.hoisted(() => {
  const values = new Map<string, string>()
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => values.set(key, value),
      removeItem: (key: string) => values.delete(key),
    },
  })
})

function makeClub(id: string, balance: number, transferBudget = 0, weeklyWage = 10_000): Club {
  return {
    id,
    name: `Club ${id}`,
    shortName: id.toUpperCase(),
    countryCode: 'BRA',
    gender: 'male',
    reputation: 75,
    finances: {
      balance,
      weeklyWage,
      transferBudget,
      revenues: [],
      expenses: [],
      sponsors: [],
      debts: [],
    },
    stadium: { name: `${id} Arena`, capacity: 35_000 },
    tactics: {
      formation: '4-3-3',
      style: 'balanced',
      instructions: [],
      lineup: [],
      substitutes: [],
    },
    aiProfile: {
      type: 'seller',
      spendingAggression: 0.5,
      youthFocus: 0.5,
      tacticalPreference: 'balanced',
    },
    staffIds: [],
    playerIds: [],
    youthAcademy: { level: 6 },
  }
}

function makePlayer(id: string, clubId: string, value = 1_000_000): Player {
  return {
    id,
    name: `Player ${id}`,
    age: 23,
    gender: 'male',
    nationality: 'BRA',
    dominantFoot: 'right',
    clubId,
    positions: [{ code: 'ST', familiarity: 95 }],
    attributes: {
      finishing: 78,
      passing: 72,
      defending: 40,
      speed: 82,
      physical: 76,
      technique: 76,
      reflexes: 20,
    },
    hidden: {
      potential: 84,
      consistency: 75,
      bigGamePerformance: 70,
    },
    morale: 80,
    fitness: 95,
    contractUntil: '2028-12-31',
    salary: 10_000,
    value,
    history: [],
  }
}

describe('transfer career flows', () => {
  let saveId: string

  beforeEach(() => {
    setActivePinia(createPinia())
    saveId = `transfer-test-${Date.now()}-${Math.floor(Math.random() * 1_000_000)}`
  })

  afterEach(async () => {
    const { activeDb, setActiveSaveId } = useActiveDb()
    activeDb.value?.close()
    setActiveSaveId(null)
    await Dexie.delete(`ElevenSimulation__${saveId}`)
    await savesRepo.delete(saveId)
  })

  async function seedCareer(careerMode: Save['careerMode'], buyerBalance: number) {
    const save: Save = {
      id: saveId,
      name: 'Transfer Career Test',
      version: '0.1.0',
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
      currentDate: '2026-01-01T00:00:00.000Z',
      playerClubId: 'buyer',
      careerMode,
      gender: 'male',
      seasons: [],
    }
    await savesRepo.create(save)
    const { activeDb, setActiveSaveId } = useActiveDb()
    setActiveSaveId(saveId)
    const db = activeDb.value!

    const buyer = makeClub('buyer', buyerBalance, 5_000_000, 20_000)
    const seller = makeClub('seller', 500_000, 100_000, 10_000)
    const targetPlayer = makePlayer('target_1', 'seller', 100_000)
    const secondPlayer = makePlayer('target_2', 'seller', 120_000)
    seller.playerIds = [targetPlayer.id, secondPlayer.id]

    const competition: Competition = {
      id: 'bra-a',
      name: 'Serie A',
      seasonId: '2026',
      type: 'league',
      gender: 'male',
      clubIds: ['buyer', 'seller'],
      rounds: [],
      standings: [],
      rules: {
        teamCount: 2,
        foreignPlayerLimit: null,
        transferWindows: [],
        promotionSpots: 0,
        relegationSpots: 0,
        pointsForWin: 3,
      },
    }

    await db.table('clubs').bulkPut([buyer, seller])
    await db.table('players').bulkPut([targetPlayer, secondPlayer])
    await db.table('competitions').put(competition)

    const saveStore = useSaveStore()
    saveStore.currentSave = save
    saveStore.playerClub = buyer
    return { db, save, buyer, seller, targetPlayer, secondPlayer }
  }

  it('persists watchlist per career across reloads and supports removal', async () => {
    await seedCareer('manager', 50_000)
    const transferStore = useTransferStore()
    await transferStore.loadTransferData('buyer')

    await transferStore.addToWatchlist('buyer', 'target_1', '2026-01-01')
    expect(transferStore.isWatchlisted('target_1')).toBe(true)

    // Reload store state from Dexie
    setActivePinia(createPinia())
    const reloadedStore = useTransferStore()
    await reloadedStore.loadTransferData('buyer')
    expect(reloadedStore.isWatchlisted('target_1')).toBe(true)

    await reloadedStore.removeFromWatchlist('buyer', 'target_1')
    expect(reloadedStore.isWatchlisted('target_1')).toBe(false)
  })

  it('accepts installment deals without available cash and allows negative balance on manager payment', async () => {
    const { db } = await seedCareer('manager', 50_000)
    const transferStore = useTransferStore()
    await transferStore.loadTransferData('buyer')

    await transferStore.sendOffer({
      id: 'offer_cashless',
      playerId: 'target_1',
      fromClubId: 'buyer',
      toClubId: 'seller',
      type: 'permanent',
      fee: 5_000_000,
      salary: 15_000,
      contractYears: 3,
      status: 'pending',
      date: '2026-01-01',
      paymentSchedule: [
        { id: 'inst_1', amount: 2_500_000, dueDate: '2026-01-05' },
        { id: 'inst_2', amount: 2_500_000, dueDate: '2026-02-05' },
      ],
    })

    const movedPlayer = await db.table('players').get('target_1')
    expect(movedPlayer?.clubId).toBe('buyer')
    expect(transferStore.obligations).toHaveLength(1)

    const obl = transferStore.obligations[0]!
    await transferStore.payInstallment(obl.id, 'inst_1', '2026-01-05')
    const updatedBuyer = await db.table('clubs').get('buyer')
    expect(updatedBuyer?.finances.balance).toBe(-2_450_000)
  })

  it('charges each instalment to the budget of the year it is due', async () => {
    const { db, buyer } = await seedCareer('manager', 50_000)
    buyer.finances.transferBudget = 10_000_000
    await db.table('clubs').put(buyer)
    const transferStore = useTransferStore()
    await transferStore.loadTransferData('buyer')
    const offer = (id: string, playerId: string, payments: [number, string][]): TransferOffer => ({
      id,
      playerId,
      fromClubId: 'buyer',
      toClubId: 'seller',
      type: 'permanent',
      fee: payments.reduce((sum, [amount]) => sum + amount, 0),
      salary: 15_000,
      contractYears: 3,
      status: 'pending',
      date: '2026-01-01',
      paymentSchedule: payments.map(([amount, dueDate], index) => ({
        id: `${id}_${index}`,
        amount,
        dueDate,
      })),
    })

    await expect(
      transferStore.sendOffer(offer('all_now', 'target_1', [[11_000_000, '2026-01-05']])),
    ).rejects.toMatchObject({ text: { params: { year: '2026' } } })
    expect((await db.table('players').get('target_1')).clubId).toBe('seller')

    await transferStore.sendOffer(
      offer('split', 'target_1', [
        [8_000_000, '2026-01-05'],
        [6_000_000, '2027-01-05'],
      ]),
    )
    expect((await db.table('players').get('target_1')).clubId).toBe('buyer')

    // 2026 still has 2 million, and 2027 counts on the result of a year too
    await transferStore.loadTransferData('buyer')
    const nextYear = 10_000_000 + transferStore.outlook!.yearlyResult - 6_000_000
    expect(transferStore.outlook!.yearlyResult).not.toBe(0)
    await expect(
      transferStore.sendOffer(
        offer('next_year', 'target_2', [
          [2_000_000, '2026-02-05'],
          [nextYear + 1_000_000, '2027-02-05'],
        ]),
      ),
    ).rejects.toMatchObject({ text: { params: { year: '2027' } } })
    await transferStore.sendOffer(
      offer('fits', 'target_2', [
        [2_000_000, '2026-02-05'],
        [nextYear - 1_000_000, '2027-02-05'],
      ]),
    )
    expect((await db.table('players').get('target_2')).clubId).toBe('buyer')
  })

  it('closes a purchase in instalments after the seller asks for more', async () => {
    const { db, targetPlayer } = await seedCareer('manager', 50_000)
    const transferStore = useTransferStore()
    await transferStore.loadTransferData('buyer')
    const first = Math.round(targetPlayer.value * 0.3)
    const second = Math.round(targetPlayer.value * 0.3)
    await transferStore.sendOffer({
      id: 'low_offer',
      playerId: 'target_1',
      fromClubId: 'buyer',
      toClubId: 'seller',
      type: 'permanent',
      fee: first + second,
      salary: 15_000,
      contractYears: 3,
      status: 'pending',
      date: '2026-01-01',
      paymentSchedule: [
        { id: 'a', amount: first, dueDate: '2026-01-05' },
        { id: 'b', amount: second, dueDate: '2027-01-05' },
      ],
    })
    expect(transferStore.offers[0]?.status).toBe('countered')

    await transferStore.acceptOffer('low_offer')
    expect((await db.table('players').get('target_1')).clubId).toBe('buyer')
    expect(transferStore.obligations[0]?.installments.map((item) => item.dueDate)).toEqual([
      '2026-01-05',
      '2027-01-05',
    ])
  })

  it('keeps the first offer next to the counter-offer and waits for the answer of the buyer', async () => {
    const { db, buyer, seller } = await seedCareer('manager', 500_000)
    const transferStore = useTransferStore()
    const player = { ...makePlayer('mine', 'buyer'), listedFor: ['transfer'] }
    await db.table('players').put(player)
    await db.table('transfer_offers').put({
      id: 'incoming',
      playerId: player.id,
      fromClubId: seller.id,
      toClubId: buyer.id,
      type: 'permanent',
      fee: 1_000_000,
      salary: 10_000,
      contractYears: 2,
      status: 'pending',
      date: '2026-01-01',
    })
    await transferStore.loadTransferData('buyer')

    await transferStore.counterOffer('incoming', {
      fee: 1_400_000,
      sellOnClause: 20,
      bonuses: { goals15: true },
      responseScheduledDate: '2026-01-04',
    })
    expect(await db.table('transfer_offers').get('incoming')).toMatchObject({
      status: 'countered',
      fee: 1_400_000,
      originalTerms: { fee: 1_000_000 },
      sellOnClause: 20,
      bonuses: { goals15: true },
    })
    await expect(transferStore.acceptOffer('incoming')).rejects.toThrow()
    expect((await db.table('players').get('mine')).clubId).toBe('buyer')
  })

  it('owes a share of the profit when selling a player bought with a sell-on', async () => {
    const { db, buyer, seller } = await seedCareer('manager', 500_000)
    const transferStore = useTransferStore()
    await db.table('players').put({
      ...makePlayer('mine', 'buyer'),
      history: [
        { seasonId: '2026', clubId: 'buyer', appearances: 9, goals: 7, assists: 0, averageRating: 7 },
      ],
    })
    await db.table('clubs').put(makeClub('seller', 5_000_000, 5_000_000))
    const deal = {
      playerId: 'mine',
      type: 'permanent',
      salary: 20_000,
      contractYears: 2,
    }
    await db.table('transfer_offers').bulkPut([
      {
        ...deal,
        id: 'bought',
        fromClubId: buyer.id,
        toClubId: 'origin',
        fee: 500_000,
        sellOnClause: 20,
        status: 'accepted',
        date: '2025-01-01',
      },
      {
        ...deal,
        id: 'sold',
        fromClubId: seller.id,
        toClubId: buyer.id,
        fee: 1_000_000,
        status: 'pending',
        date: '2026-01-01',
      },
    ])
    await transferStore.loadTransferData('buyer')
    await transferStore.acceptOffer('sold')

    expect(transferStore.obligations.find((item) => item.origin === 'sellOn')).toMatchObject({
      debtorClubId: 'buyer',
      creditorClubId: 'origin',
      originalFee: 100_000,
    })
    expect((await db.table('transfer_offers').get('sold')).goalsBeforeTransfer).toEqual({
      seasonId: '2026',
      goals: 7,
    })
  })

  it('puts a player on the market and takes him off', async () => {
    const { db } = await seedCareer('manager', 500_000)
    await db.table('players').put(makePlayer('mine', 'buyer'))
    const transferStore = useTransferStore()
    await transferStore.setPlayerListing('mine', ['transfer', 'loan'])
    expect((await db.table('players').get('mine')).listedFor).toEqual(['transfer', 'loan'])
    await transferStore.setPlayerListing('mine', [])
    expect((await db.table('players').get('mine')).listedFor).toBeUndefined()
  })

  it('enforces weekly-wage reserve in coach mode when advancing the calendar', async () => {
    const { db } = await seedCareer('coach', 50_000)
    const transferStore = useTransferStore()
    const calendarStore = useCalendarStore()
    await transferStore.loadTransferData('buyer')

    // Installment of 500k with balance ~50k -> remaining < weeklyWage -> must stay overdue
    await db.table('transfer_obligations').put({
      id: 'obl_coach',
      transferId: 'tr_coach',
      playerId: 'target_1',
      debtorClubId: 'buyer',
      creditorClubId: 'seller',
      originalFee: 500_000,
      createdAt: '2026-01-01',
      lastInterestAccrualDate: '2026-01-01',
      installments: [
        {
          id: 'inst_coach_1',
          amount: 500_000,
          dueDate: '2026-01-03',
          accruedInterest: 0,
          status: 'scheduled',
        },
      ],
      interestRateMonthly: 0.01,
      renegotiationCount: 0,
      renegotiations: [],
      notices: [],
      status: 'current',
    } satisfies TransferObligation)

    await calendarStore.advanceWeek()
    const obl = (await db.table('transfer_obligations').get('obl_coach')) as TransferObligation
    expect(obl.status).toBe('overdue')
    expect(obl.installments[0]?.status).toBe('scheduled')
  })

  it('blocks incoming transfer registration during an active transfer ban without partial writes', async () => {
    const { db } = await seedCareer('manager', 500_000)
    const transferStore = useTransferStore()

    await db.table('transfer_obligations').put({
      id: 'obl_banned',
      transferId: 'tr_banned',
      playerId: 'target_1',
      debtorClubId: 'buyer',
      creditorClubId: 'seller',
      originalFee: 100_000,
      createdAt: '2025-06-01',
      lastInterestAccrualDate: '2025-12-01',
      installments: [
        {
          id: 'inst_b1',
          amount: 100_000,
          dueDate: '2025-07-01',
          accruedInterest: 0,
          status: 'scheduled',
        },
      ],
      interestRateMonthly: 0.01,
      renegotiationCount: 0,
      renegotiations: [],
      notices: [],
      legalCase: {
        id: 'case_1',
        jurisdiction: 'national_federation',
        countryCode: 'BRA',
        status: 'ruled',
        filedAt: '2025-11-01',
        rulingDate: '2025-12-15',
        ruling: 'adverse',
        resolvedAt: '2025-12-15',
      },
      status: 'overdue',
    } satisfies TransferObligation)

    await transferStore.loadTransferData('buyer')
    expect(transferStore.transferBan.active).toBe(true)

    await expect(
      transferStore.sendOffer({
        id: 'offer_blocked',
        playerId: 'target_2',
        fromClubId: 'buyer',
        toClubId: 'seller',
        type: 'permanent',
        fee: 200_000,
        salary: 15_000,
        contractYears: 3,
        status: 'pending',
        date: '2026-01-01',
        paymentSchedule: [{ id: 'inst_ok', amount: 200_000, dueDate: '2026-02-01' }],
      }),
    ).rejects.toThrow(/transfer ban/i)

    const target2 = await db.table('players').get('target_2')
    expect(target2?.clubId).toBe('seller')
    expect(await db.table('transfer_offers').get('offer_blocked')).toBeUndefined()
  })
})
