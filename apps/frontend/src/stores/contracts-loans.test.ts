import 'fake-indexeddb/auto'
import Dexie from 'dexie'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import type { LoanDeal } from '@eleven/shared-types'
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

    const res = await transferStore.renewContract(
      'p_own',
      23_000,
      '2029-06-30',
      '2026-01-10',
      4_000_000,
    )
    expect(res.accepted).toBe(true)

    const updated = await db.table<Player>('players').get('p_own')
    expect(updated?.salary).toBe(23_000)
    expect(updated?.contractUntil).toBe('2029-06-30')
    expect(updated?.releaseClause).toBe(4_000_000)
  })

  const purchase: TransferOffer = {
    id: 'buy',
    playerId: 'p_loan',
    fromClubId: 'user_club',
    toClubId: 'ai_club',
    type: 'permanent',
    fee: 3_000_000,
    salary: 20_000,
    contractYears: 3,
    status: 'pending',
    date: '2026-01-10',
    awaitsPlayer: true,
  }

  /** The career values the players again when it opens. */
  const priceOf = async (db: SaveDatabase, ratio: number) => {
    const player = (await db.table<Player>('players').get('p_loan'))!
    const club = (await db.table<Club>('clubs').get('user_club'))!
    const finances = { ...club.finances, balance: 900_000_000, transferBudget: 900_000_000 }
    await db.table('clubs').put({ ...club, finances })
    return Math.round(player.value * ratio)
  }

  it('agrees with the club first, and then with the player on wage, end and clause', async () => {
    const { db } = await seedSave()
    const store = useTransferStore()
    const agreed = await store.sendOffer({ ...purchase, fee: await priceOf(db, 1.5) })
    expect(agreed).toMatchObject({ status: 'pending', clubAgreed: true })
    expect((await db.table<Player>('players').get('p_loan'))?.clubId).toBe('ai_club')

    const terms = { salary: 25_000, contractUntil: '2028-06-30', releaseClause: 6_000_000 }
    await expect(store.signPlayer('buy', { ...terms, salary: 5_000 })).rejects.toThrow()
    await expect(
      store.signPlayer('buy', { ...terms, contractUntil: '2026-03-31' }),
    ).rejects.toMatchObject({ text: { key: 'transfers.reasons.contractLength' } })
    expect((await store.signPlayer('buy', terms)).status).toBe('accepted')
    expect(await db.table<Player>('players').get('p_loan')).toMatchObject({
      clubId: 'user_club',
      ...terms,
    })
    expect(store.offers[0]).toMatchObject({ id: 'buy', status: 'accepted' })
  })

  it('opens the talks with the player when the manager accepts what the club asks', async () => {
    const { db } = await seedSave()
    const store = useTransferStore()
    const offer = await store.sendOffer({ ...purchase, fee: await priceOf(db, 1.1) })
    expect(offer.status).toBe('countered')
    expect(await store.acceptOffer('buy')).toMatchObject({ clubAgreed: true, status: 'pending' })
  })

  it('signs a pre-contract out of the window, and then nobody else takes the player', async () => {
    const { db } = await seedSave()
    const store = useTransferStore()
    const offer: TransferOffer = {
      ...purchase,
      id: 'pre',
      fee: 0,
      salary: 40_000,
      contractUntil: '2029-12-31',
      releaseClause: 5_000_000,
      preContract: true,
      date: '2026-07-10',
    }
    await expect(store.sendOffer({ ...offer, date: '2026-05-10' })).rejects.toMatchObject({
      text: { key: 'errors.preContractUnavailable' },
    })
    expect((await store.sendOffer(offer)).status).toBe('accepted')
    const player = await db.table<Player>('players').get('p_loan')
    expect(player).toMatchObject({
      clubId: 'ai_club',
      preContract: { clubId: 'user_club', salary: 40_000, contractUntil: '2029-12-31' },
    })
    expect(await db.table('transfer_obligations').count()).toBe(0)
    await expect(store.sendOffer({ ...purchase, id: 'late' })).rejects.toMatchObject({
      text: { key: 'errors.preContractSigned' },
    })
  })

  it('cannot refuse who pays the release clause until the player signs another one', async () => {
    const { db } = await seedSave()
    const store = useTransferStore()
    const own = (await db.table<Player>('players').get('p_own'))!
    await db.table('players').put({ ...own, releaseClause: 2_000_000 })
    const incoming = { ...purchase, id: 'in', playerId: 'p_own', fromClubId: 'ai_club' }
    await db.table('transfer_offers').put({ ...incoming, toClubId: 'user_club', fee: 2_000_000 })
    const blocked = { text: { key: 'errors.releaseClausePaid' } }
    await expect(store.rejectOffer('in')).rejects.toMatchObject(blocked)
    await expect(store.counterOffer('in', 3_000_000)).rejects.toMatchObject(blocked)
    await store.renewContract('p_own', 30_000, '2030-12-31', '2026-01-10', 4_000_000)
    await store.rejectOffer('in')
    expect((await db.table('transfer_offers').get('in')).status).toBe('rejected')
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

  /** A loan of the player of the other club, in which the manager pays all of the wage. */
  function loanOffer(id: string, loan: Partial<LoanDeal> = {}, date = '2026-01-10'): TransferOffer {
    return {
      id,
      playerId: 'p_loan',
      fromClubId: 'user_club',
      toClubId: 'ai_club',
      type: 'loan',
      fee: 0,
      salary: 20_000,
      contractYears: 1,
      status: 'pending',
      date,
      loan: {
        id: `deal_${id}`,
        playerId: 'p_loan',
        fromClubId: 'ai_club',
        toClubId: 'user_club',
        startDate: date,
        endDate: '2026-07-10',
        salaryShare: 1,
        ...loan,
      },
    }
  }
  const borrowed = (db: Dexie) => db.table<Player>('players').get('p_loan')

  it('sends a borrowed player back, unless the loan forbids it', async () => {
    const { db } = await seedSave()
    const store = useTransferStore()
    await store.sendOffer(loanOffer('free'))
    await store.returnLoan('p_loan', '2026-02-10')
    expect(await borrowed(db)).toMatchObject({ clubId: 'ai_club' })
    expect((await borrowed(db))?.loan).toBeUndefined()
    expect(await db.table<Club>('clubs').get('user_club')).toMatchObject({ playerIds: ['p_own'] })

    await store.sendOffer(loanOffer('bound', { noEarlyReturn: true }))
    await expect(store.returnLoan('p_loan', '2026-02-10')).rejects.toMatchObject({
      text: { key: 'errors.noEarlyReturn' },
    })
    expect((await borrowed(db))?.clubId).toBe('user_club')
  })

  it('buys with the option of the loan, and the save opens with him still bought', async () => {
    const { db } = await seedSave()
    const store = useTransferStore()
    await store.loadTransferData('user_club')
    await db.table('players').update('p_loan', { value: 2_000_000 })
    await store.sendOffer(loanOffer('loan', { purchase: { type: 'option', fee: 4_000_000 } }))
    expect((await borrowed(db))?.loan?.purchase).toEqual({ type: 'option', fee: 4_000_000 })
    expect(store.obligations).toEqual([])

    await store.buyFromLoan('p_loan', '2026-02-10')
    await recordLoansOnPlayers(db as SaveDatabase, '2026-02-10')
    const bought = await borrowed(db)
    expect(bought).toMatchObject({ clubId: 'user_club', contractUntil: '2029-02-10' })
    expect(bought?.loan).toBeUndefined()
    expect(store.obligations).toMatchObject([
      { debtorClubId: 'user_club', creditorClubId: 'ai_club', originalFee: 4_000_000 },
    ])
    expect(await store.processDueLoanReturns('2026-07-10')).toEqual([])
    expect((await borrowed(db))?.clubId).toBe('user_club')
  })

  it('counts an obligation to buy in the budget from the first day', async () => {
    const { db } = await seedSave()
    const store = useTransferStore()
    await store.loadTransferData('user_club')
    await db.table('players').update('p_loan', { value: 2_000_000 })
    const obligation = (fee: number) => ({ purchase: { type: 'obligation' as const, fee } })
    await expect(
      store.sendOffer(loanOffer('dear', obligation(900_000_000))),
    ).rejects.toMatchObject({ text: { key: 'errors.transferBudget' } })
    await store.sendOffer(loanOffer('loan', obligation(4_000_000)))
    expect(store.obligations[0]?.installments).toMatchObject([
      { amount: 4_000_000, dueDate: '2026-07-10' },
    ])
    await expect(store.returnLoan('p_loan', '2026-02-10')).rejects.toMatchObject({
      text: { key: 'errors.loanAlreadySold' },
    })
    expect((await borrowed(db))?.clubId).toBe('user_club')
  })

  it('extends the loan only in its last two months, even with the window closed', async () => {
    const { db, saveStore } = await seedSave()
    const store = useTransferStore()
    await store.sendOffer(loanOffer('first'))
    const longer = (date: string) => loanOffer(`longer_${date}`, { endDate: '2027-01-10' }, date)
    await expect(store.sendOffer(longer('2026-05-09'))).rejects.toMatchObject({
      text: { key: 'errors.loanTalksClosed' },
    })
    saveStore.updateCurrentSaveDate('2026-05-10')
    await store.sendOffer(longer('2026-05-10'))
    expect((await borrowed(db))?.loan?.loanUntil).toBe('2027-01-10')
    expect(await store.processDueLoanReturns('2026-07-10')).toEqual([])
  })

  it('answers who wants to borrow a player with other terms', async () => {
    const { db } = await seedSave()
    const store = useTransferStore()
    const offer: TransferOffer = {
      ...loanOffer('incoming', { salaryShare: 0.5 }),
      playerId: 'p_own',
      fromClubId: 'ai_club',
      toClubId: 'user_club',
    }
    await db.table('transfer_offers').put(offer)
    await store.loadTransferData('user_club')
    const purchase = { type: 'option' as const, fee: 2_000_000 }
    await store.counterOffer('incoming', { fee: 0, loan: { salaryShare: 0.75, purchase } })
    expect(store.offers[0]).toMatchObject({
      status: 'pending',
      loan: { salaryShare: 0.75, purchase },
      originalTerms: { loan: { salaryShare: 0.5 } },
    })
    await store.counterOffer('incoming', { fee: 0, loan: { salaryShare: 1 } })
    // The limit counts from what the club first offered
    expect(store.offers[0]?.status).toBe('rejected')
  })
})
