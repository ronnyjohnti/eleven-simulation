import { describe, it, expect } from 'vitest'
import type { Club, LoanDeal, Player, TransferOffer } from '@eleven/shared-types'
import {
  evaluateContractRenewal,
  evaluateLoanOffer,
  processExpiredLoans,
} from '../src/transfer/contracts'

function makePlayer(overrides: Partial<Player> = {}): Player {
  return {
    id: 'p1',
    name: 'Carlos Silva',
    age: 23,
    gender: 'male',
    nationality: 'BRA',
    dominantFoot: 'right',
    positions: [{ code: 'CM', familiarity: 92 }],
    attributes: {
      finishing: 70,
      passing: 78,
      defending: 68,
      speed: 74,
      physical: 72,
      technique: 76,
      reflexes: 20,
    },
    hidden: {
      consistency: 70,
      bigGamePerformance: 68,
      potential: 82,
    },
    morale: 72,
    fitness: 90,
    clubId: 'c1',
    contractUntil: '2026-06-30',
    salary: 20_000,
    value: 2_500_000,
    history: [],
    ...overrides,
  }
}

function makeClub(overrides: Partial<Club> = {}): Club {
  return {
    id: 'c1',
    name: 'Atlético Teste',
    shortName: 'ATT',
    countryCode: 'BRA',
    gender: 'male',
    reputation: 75,
    finances: {
      balance: 10_000_000,
      weeklyWage: 50_000,
      transferBudget: 5_000_000,
      revenues: [],
      expenses: [],
      sponsors: [],
      debts: [],
    },
    stadium: { name: 'Arena Teste', capacity: 30_000 },
    playerIds: ['p1'],
    staffIds: [],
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
    youthAcademy: { level: 3 },
    ...overrides,
  }
}

describe('evaluateContractRenewal', () => {
  it('accepts a fair renewal offer and extends contractUntil', () => {
    const player = makePlayer({ salary: 20_000, value: 2_500_000, morale: 75 })
    const club = makeClub({ reputation: 82 })

    const res = evaluateContractRenewal(player, club, 22_000, '2029-06-30', '2026-01-15')
    expect(res.accepted).toBe(true)
    expect(res.newContractUntil).toBe('2029-06-30')
  })

  it('rejects low salary offers and returns requestedSalary', () => {
    const player = makePlayer({ salary: 30_000, value: 4_000_000, morale: 35 })
    const club = makeClub({ reputation: 65 })

    const res = evaluateContractRenewal(player, club, 15_000, '2028-01-31', '2026-01-15')
    expect(res.accepted).toBe(false)
    expect(res.requestedSalary).toBeGreaterThan(15_000)
    expect(res.reason).toBeDefined()
  })

  it('rejects invalid salary or contract end', () => {
    const player = makePlayer()
    const club = makeClub()

    expect(evaluateContractRenewal(player, club, 0, '2028-01-31', '2026-01-15').accepted).toBe(false)
    expect(evaluateContractRenewal(player, club, 25_000, '2031-02-28', '2026-01-15').accepted).toBe(false)
    expect(evaluateContractRenewal(player, club, 25_000, '2026-06-30', '2026-01-15').accepted).toBe(false)
  })
})

describe('evaluateLoanOffer', () => {
  it('accepts loan offers with high salary share', () => {
    const player = makePlayer({ age: 21 })
    const sellingClub = makeClub()
    const offer: TransferOffer = {
      id: 'o1',
      playerId: 'p1',
      fromClubId: 'c2',
      toClubId: 'c1',
      type: 'loan',
      fee: 0,
      salary: 20_000,
      contractYears: 1,
      status: 'pending',
      date: '2026-01-15',
      loan: {
        id: 'l1',
        playerId: 'p1',
        fromClubId: 'c1',
        toClubId: 'c2',
        startDate: '2026-01-15',
        endDate: '2026-12-31',
        salaryShare: 0.75,
      },
    }

    const res = evaluateLoanOffer(offer, player, sellingClub)
    expect(res.decision).toBe('accepted')
  })

  it('counters or rejects loan offers with very low salary share', () => {
    const player = makePlayer({ age: 26 })
    const sellingClub = makeClub({
      aiProfile: {
        type: 'seller',
        spendingAggression: 0.6,
        youthFocus: 0.4,
        tacticalPreference: 'balanced',
      },
    })
    const offer: TransferOffer = {
      id: 'o2',
      playerId: 'p1',
      fromClubId: 'c2',
      toClubId: 'c1',
      type: 'loan',
      fee: 0,
      salary: 20_000,
      contractYears: 1,
      status: 'pending',
      date: '2026-01-15',
      loan: {
        id: 'l2',
        playerId: 'p1',
        fromClubId: 'c1',
        toClubId: 'c2',
        startDate: '2026-01-15',
        endDate: '2026-12-31',
        salaryShare: 0.3,
      },
    }

    expect(evaluateLoanOffer(offer, player, sellingClub).decision).toBe('countered')

    const lowOffer: TransferOffer = {
      ...offer,
      loan: { ...offer.loan!, salaryShare: 0.1 },
    }
    expect(evaluateLoanOffer(lowOffer, player, sellingClub).decision).toBe('rejected')
  })
})

describe('processExpiredLoans', () => {
  it('returns players to their parent club when endDate <= currentDate', () => {
    const parentClub = makeClub({ id: 'c1', playerIds: [] })
    const borrowingClub = makeClub({ id: 'c2', name: 'Destino FC', playerIds: ['p1'] })
    const loanedPlayer = makePlayer({ id: 'p1', clubId: 'c2' })
    const dueLoan: LoanDeal = {
      id: 'l_due',
      playerId: 'p1',
      fromClubId: 'c1',
      toClubId: 'c2',
      startDate: '2025-07-01',
      endDate: '2026-06-30',
      salaryShare: 1,
    }
    const futureLoan: LoanDeal = {
      id: 'l_future',
      playerId: 'p2',
      fromClubId: 'c1',
      toClubId: 'c2',
      startDate: '2026-01-01',
      endDate: '2026-12-31',
      salaryShare: 1,
    }

    const res = processExpiredLoans(
      [dueLoan, futureLoan],
      [loanedPlayer],
      [parentClub, borrowingClub],
      '2026-06-30',
    )

    expect(res.returnedLoanIds).toEqual(['l_due'])
    expect(res.records).toHaveLength(1)
    expect(res.players[0]?.clubId).toBe('c1')
    expect(res.clubs.find((c) => c.id === 'c1')?.playerIds).toContain('p1')
    expect(res.clubs.find((c) => c.id === 'c2')?.playerIds).not.toContain('p1')
  })
})
