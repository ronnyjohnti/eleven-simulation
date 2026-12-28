import { describe, expect, it } from 'vitest'
import type { Club, Player } from '@eleven/shared-types'
import { calculateWeeklyFinances } from '../src/finance/calculator'

function createClub(): Club {
  return {
    id: 'club-1',
    name: 'Test Club',
    shortName: 'Test',
    gender: 'male',
    reputation: 50,
    finances: {
      balance: 1_000_000,
      weeklyWage: 0,
      transferBudget: 500_000,
      revenues: [],
      expenses: [],
      sponsors: [
        {
          type: 'master',
          sponsorName: 'Active',
          value: 520_000,
          contractUntil: '2026-12-31T00:00:00.000Z',
        },
        {
          type: 'regional',
          sponsorName: 'Expired',
          value: 520_000,
          contractUntil: '2024-12-31T00:00:00.000Z',
        },
      ],
      debts: [{ amount: 520_000, interestRate: 10, dueDate: '2027-01-01', creditorName: 'Bank' }],
    },
    stadium: { name: 'Test Ground', capacity: 10_000 },
    tactics: {
      formation: '4-4-2',
      style: 'balanced',
      instructions: [],
      lineup: [],
      substitutes: [],
    },
    aiProfile: {
      type: 'neutral',
      spendingAggression: 50,
      youthFocus: 50,
      tacticalPreference: 'balanced',
    },
    staffIds: [],
    playerIds: ['player-1'],
    youthAcademy: { level: 1 },
  }
}

function createPlayer(): Player {
  return {
    id: 'player-1',
    name: 'Test Player',
    age: 24,
    gender: 'male',
    nationality: 'BR',
    dominantFoot: 'right',
    positions: [{ code: 'CM', familiarity: 100 }],
    attributes: {
      finishing: 50,
      passing: 50,
      defending: 50,
      speed: 50,
      physical: 50,
      technique: 50,
      reflexes: 50,
    },
    hidden: { consistency: 10, bigGamePerformance: 10, potential: 15 },
    morale: 70,
    fitness: 90,
    contractUntil: '2027-01-01',
    salary: 12_000,
    value: 1_000_000,
    clubId: 'club-1',
    history: [],
  }
}

describe('weekly finances', () => {
  it('charges wages and debt interest, accrues active sponsorship, and pays tickets only at home', () => {
    const club = createClub()
    const players = [createPlayer()]
    const options = { date: '2025-01-10T00:00:00.000Z' }
    const noHomeMatch = calculateWeeklyFinances(club, players, options)
    const homeMatch = calculateWeeklyFinances(club, players, { ...options, homeMatch: true })

    expect(noHomeMatch.breakdown).toEqual({
      wages: 12_000,
      staffWages: 0,
      rentPaid: 0,
      rentReceived: 0,
      ticketRevenue: 0,
      sponsorshipRevenue: 10_000,
      broadcastRevenue: 0,
      operatingRevenue: 0,
      administration: 0,
      maintenance: 0,
      debtPayment: 0,
      debtInterest: 1_000,
    })
    expect(noHomeMatch.netChange).toBe(-3_000)
    expect(noHomeMatch.balance).toBe(997_000)
    expect(homeMatch.breakdown.ticketRevenue).toBe(120_000)
    expect(homeMatch.balance).toBe(1_117_000)
  })

  it('excludes sponsorships after their contract end date', () => {
    const club = createClub()
    const result = calculateWeeklyFinances(club, [createPlayer()], {
      date: '2027-01-01T00:00:00.000Z',
    })

    expect(result.breakdown.sponsorshipRevenue).toBe(0)
  })
})
