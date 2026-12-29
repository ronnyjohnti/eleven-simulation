import 'fake-indexeddb/auto'
import Dexie from 'dexie'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import type { Club, Player, Save, TransferOffer } from '@eleven/shared-types'
import type { SaveDatabase } from '@/db/saveDatabase'
import { useActiveDb } from '@/composables/useActiveDb'
import { useSaveStore } from './useSaveStore'
import { useTransferStore } from './useTransferStore'
import { recordLoansOnPlayers } from '@/services/older-loans'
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

function makeClub(id: string, balance: number, playerIds: string[] = []): Club {
  return {
    id,
    name: `Club ${id}`,
    shortName: id.toUpperCase(),
    countryCode: 'BRA',
    gender: 'male',
    reputation: 75,
    finances: {
      balance,
      weeklyWage: 20_000,
      transferBudget: balance,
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
      type: 'developer',
      spendingAggression: 0.5,
      youthFocus: 0.7,
      tacticalPreference: 'balanced',
    },
    staffIds: [],
    playerIds,
    youthAcademy: { level: 5 },
  }
}

function makePlayer(id: string, clubId: string, salary = 15_000, value = 1_500_000): Player {
  return {
    id,
    name: `Player ${id}`,
    age: 21,
    gender: 'male',
    nationality: 'BRA',
    dominantFoot: 'right',
    clubId,
    positions: [{ code: 'CM', familiarity: 92 }],
    attributes: {
      finishing: 72,
      passing: 78,
      defending: 66,
      speed: 77,
      physical: 74,
      technique: 76,
      reflexes: 20,
    },
    hidden: {
      potential: 85,
      consistency: 74,
      bigGamePerformance: 70,
    },
    morale: 80,
    fitness: 95,
    contractUntil: '2026-12-31',
    salary,
    value,
    history: [],
  }
}

describe('contracts & loans store flows', () => {
  let saveId: string

  beforeEach(() => {
    setActivePinia(createPinia())
    saveId = `contracts-loans-${Date.now()}-${Math.floor(Math.random() * 1_000_000)}`
  })

  afterEach(async () => {
    const { activeDb, setActiveSaveId } = useActiveDb()
    activeDb.value?.close()
    setActiveSaveId(null)
    await Dexie.delete(`eleven-save-${saveId}`)
    await Dexie.delete('eleven-app')
  })

  async function seedSave() {
    const save: Save = {
      id: saveId,
      name: 'Contracts Test',
      version: '0.1.0',
      createdAt: '2026-01-10T00:00:00.000Z',
      updatedAt: '2026-01-10T00:00:00.000Z',
      currentDate: '2026-01-10T00:00:00.000Z',
      playerClubId: 'user_club',
      careerMode: 'manager',
      gender: 'male',
      seasons: [],
    }
    await savesRepo.create(save)
    const { activeDb, setActiveSaveId } = useActiveDb()
    setActiveSaveId(saveId)
    const db = activeDb.value!
    await db.table<Club>('clubs').bulkPut([
      makeClub('user_club', 5_000_000, ['p_own']),
      makeClub('ai_club', 3_000_000, ['p_loan']),
    ])
    await db.table<Player>('players').bulkPut([
      makePlayer('p_own', 'user_club', 15_000, 1_500_000),
      makePlayer('p_loan', 'ai_club', 20_000, 2_000_000),
    ])
    const saveStore = useSaveStore()
    await saveStore.loadSave(saveId)
    return { db, saveStore }
  }

  it('renews a player contract and updates salary and contractUntil', async () => {
    const { db } = await seedSave()
    const transferStore = useTransferStore()

    const res = await transferStore.renewContract('p_own', 23_000, 3, '2026-01-10')
    expect(res.accepted).toBe(true)

    const updated = await db.table<Player>('players').get('p_own')
    expect(updated?.salary).toBe(23_000)
    expect(updated?.contractUntil).toBe('2029-01-10')
  })

  it('releases a club player into free agency and removes from club roster', async () => {
    const { db } = await seedSave()
    const transferStore = useTransferStore()

    await transferStore.releaseClubPlayer('p_own')

    const player = await db.table<Player>('players').get('p_own')
    const club = await db.table<Club>('clubs').get('user_club')
    expect(player?.clubId).toBeNull()
    expect(club?.playerIds).not.toContain('p_own')
  })

  it('signs a player without a club for the wages alone', async () => {
    const { db } = await seedSave()
    const transferStore = useTransferStore()
    const before = await db.table<Club>('clubs').get('user_club')
    await transferStore.releaseClubPlayer('p_own')

    const offer: TransferOffer = {
      id: 'offer_free',
      playerId: 'p_own',
      fromClubId: 'user_club',
      toClubId: '',
      type: 'permanent',
      fee: 0,
      salary: 1_000,
      contractYears: 2,
      status: 'pending',
      date: '2026-01-10',
    }
    await expect(transferStore.sendOffer(offer)).rejects.toThrow()
    expect((await db.table<Player>('players').get('p_own'))?.clubId).toBeNull()

    await transferStore.sendOffer({ ...offer, salary: 40_000 })
    expect(await db.table<Player>('players').get('p_own')).toMatchObject({
      clubId: 'user_club',
      salary: 40_000,
      contractUntil: '2028-01-10',
    })
    const after = await db.table<Club>('clubs').get('user_club')
    expect(after?.playerIds).toContain('p_own')
    expect(after?.finances.balance).toBe(before?.finances.balance)
    expect(await db.table('transfer_obligations').count()).toBe(0)

    // Already under contract: he is not free any more
    await expect(
      transferStore.sendOffer({ ...offer, id: 'again', salary: 40_000 }),
    ).rejects.toThrow()
  })

  it('buys from other clubs only in the window, and signs nobody with the money below zero', async () => {
    const { db } = await seedSave()
    const transferStore = useTransferStore()
    const offer: TransferOffer = {
      id: 'offer_window',
      playerId: 'p_loan',
      fromClubId: 'user_club',
      toClubId: 'ai_club',
      type: 'permanent',
      fee: 100_000,
      salary: 40_000,
      contractYears: 2,
      status: 'pending',
      date: '2026-05-10',
    }
    await expect(transferStore.sendOffer(offer)).rejects.toMatchObject({
      text: { key: 'errors.windowClosed' },
    })
    const club = (await db.table<Club>('clubs').get('user_club'))!
    await db.table('clubs').put({ ...club, finances: { ...club.finances, balance: -1 } })
    await transferStore.releaseClubPlayer('p_own')
    await expect(
      transferStore.sendOffer({ ...offer, playerId: 'p_own', toClubId: '', fee: 0 }),
    ).rejects.toMatchObject({ text: { key: 'errors.signingsInDebt' } })
  })

  it('does not release a player who belongs to another club', async () => {
    const { db } = await seedSave()
    const loan = {
      id: 'loan',
      playerId: 'p_loan',
      fromClubId: 'ai_club',
      toClubId: 'user_club',
      startDate: '2026-01-10',
      endDate: '2099-01-10',
      salaryShare: 1,
    }
    await db.table('players').update('p_loan', { clubId: 'user_club' })
    await db.table('transfer_offers').put({ ...loan, type: 'loan', status: 'accepted', loan })
    // As in the careers in which only the deal knew about the loan
    await recordLoansOnPlayers(db as SaveDatabase, '2026-05-10')
    await expect(useTransferStore().releaseClubPlayer('p_loan')).rejects.toThrow()
    await db.table('transfer_offers').put({
      id: 'sale',
      playerId: 'p_loan',
      fromClubId: 'ai_club',
      toClubId: 'user_club',
      type: 'permanent',
      fee: 100_000,
      salary: 20_000,
      contractYears: 2,
      status: 'pending',
      date: '2026-01-10',
    })
    await useTransferStore().loadTransferData('user_club')
    await expect(useTransferStore().acceptOffer('sale')).rejects.toMatchObject({
      text: { key: 'errors.sellOnLoan' },
    })
    expect((await db.table<Player>('players').get('p_loan'))?.clubId).toBe('user_club')
  })

  it('sends a loan offer, completes the loan, and returns the player when due', async () => {
    const { db } = await seedSave()
    const transferStore = useTransferStore()

    const offer: TransferOffer = {
      id: 'offer_loan_1',
      playerId: 'p_loan',
      fromClubId: 'user_club',
      toClubId: 'ai_club',
      type: 'loan',
      fee: 0,
      salary: 20_000,
      contractYears: 1,
      status: 'pending',
      date: '2026-01-10',
      loan: {
        id: 'loan_1',
        playerId: 'p_loan',
        fromClubId: 'ai_club',
        toClubId: 'user_club',
        startDate: '2026-01-10',
        endDate: '2026-07-10',
        salaryShare: 1,
      },
    }

    await transferStore.sendOffer(offer)

    const loanedPlayer = await db.table<Player>('players').get('p_loan')
    const userClub = await db.table<Club>('clubs').get('user_club')
    const aiClub = await db.table<Club>('clubs').get('ai_club')
    expect(loanedPlayer?.clubId).toBe('user_club')
    expect(loanedPlayer?.loan).toMatchObject({ loanedFromClubId: 'ai_club', wageSharePercentage: 100 })
    expect(userClub?.playerIds).toContain('p_loan')
    expect(aiClub?.playerIds).not.toContain('p_loan')

    // Process due loan returns on or after endDate
    const returned = await transferStore.processDueLoanReturns('2026-07-10')
    expect(returned).toEqual(['loan_1'])

    const returnedPlayer = await db.table<Player>('players').get('p_loan')
    const userClubAfter = await db.table<Club>('clubs').get('user_club')
    const aiClubAfter = await db.table<Club>('clubs').get('ai_club')
    expect(returnedPlayer?.clubId).toBe('ai_club')
    expect(returnedPlayer?.loan).toBeUndefined()
    expect(userClubAfter?.playerIds).not.toContain('p_loan')
    expect(aiClubAfter?.playerIds).toContain('p_loan')
  })
})
