import { describe, expect, it } from 'vitest'
import type { Club, TransferOffer } from '@eleven/shared-types'
import {
  canAffordOffer,
  checkScheduleBudget,
  getTransferBudgetYears,
  rescaleSchedule,
} from '../src/transfer/budget'
import { buildObligationFromTransfer } from '../src/transfer/obligations'

const club = { id: 'buyer', finances: { transferBudget: 100, balance: 80 } } as Club

function offer(...payments: [number, string][]): TransferOffer {
  return {
    id: 'offer',
    playerId: 'player',
    fromClubId: 'buyer',
    toClubId: 'seller',
    type: 'permanent',
    fee: payments.reduce((sum, [amount]) => sum + amount, 0),
    salary: 1,
    contractYears: 1,
    status: 'pending',
    date: '2026-03-01',
    paymentSchedule: payments.map(([amount, dueDate], index) => ({
      id: String(index),
      amount,
      dueDate,
    })),
  }
}

const bought = [
  buildObligationFromTransfer(offer([60, '2026-12-31'], [30, '2027-01-01']), 'first', '2026-03-01'),
]

describe('transfer budget', () => {
  it('counts each instalment only in the year it is due', () => {
    expect(getTransferBudgetYears(club, bought, '2026-03-01')).toEqual([
      { year: 2026, budget: 100, committed: 60, available: 40 },
      { year: 2027, budget: 100, committed: 30, available: 70 },
    ])
    expect(getTransferBudgetYears(club, bought, '2028-01-01')).toEqual([
      { year: 2028, budget: 100, committed: 0, available: 100 },
    ])
  })

  it('keeps counting what was already paid and ignores what the club has to receive', () => {
    const paid = bought.map((item) => ({
      ...item,
      installments: item.installments.map((row) => ({ ...row, status: 'paid' as const })),
    }))
    expect(getTransferBudgetYears(club, paid, '2026-03-01')[0]?.available).toBe(40)
    const seller = { ...club, id: 'seller' }
    expect(getTransferBudgetYears(seller, bought, '2026-03-01')[0]?.available).toBe(100)
  })

  it('checks a new schedule year by year', () => {
    const { paymentSchedule } = offer([40, '2026-05-01'], [71, '2027-05-01'])
    expect(
      checkScheduleBudget(club, bought, paymentSchedule!).map(({ year, fits }) => [year, fits]),
    ).toEqual([
      [2026, true],
      [2027, false],
    ])
  })

  it('needs cash only for what is due in the year of the offer', () => {
    expect(canAffordOffer(club, [], offer([90, '2026-05-01']))).toBe(false)
    expect(canAffordOffer(club, [], offer([80, '2026-05-01'], [100, '2027-05-01']))).toBe(true)
  })

  it('spreads a new fee over the same dates', () => {
    const { paymentSchedule } = offer([60, '2026-05-01'], [40, '2027-05-01'])
    const rescaled = rescaleSchedule(paymentSchedule!, 151)
    expect(rescaled.map((row) => row.amount)).toEqual([91, 60])
  })
})
