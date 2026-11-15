import { describe, expect, it } from 'vitest'
import type { Club, TransferOffer } from '@eleven/shared-types'
import {
  addCareerDays,
  buildObligationFromTransfer,
  daysBetweenCareerDates,
  getClubTransferBan,
  getObligationRemainingTotal,
  payObligationInstallment,
  processTransferObligationsForDate,
  renegotiateTransferObligation,
  validatePaymentSchedule,
} from '../src'

function makeClub(id: string, balance: number, weeklyWage = 10_000, countryCode = 'BRA'): Club {
  return {
    id,
    name: `Club ${id}`,
    shortName: id.toUpperCase(),
    countryCode,
    gender: 'male',
    reputation: 70,
    finances: {
      balance,
      weeklyWage,
      transferBudget: 100_000,
      revenues: [],
      expenses: [],
      sponsors: [],
      debts: [],
    },
    stadium: { name: `${id} Arena`, capacity: 30_000 },
    tactics: {
      formation: '4-3-3',
      style: 'balanced',
      instructions: [],
      lineup: [],
      substitutes: [],
    },
    aiProfile: {
      type: 'neutral',
      spendingAggression: 0.5,
      youthFocus: 0.5,
      tacticalPreference: 'balanced',
    },
    staffIds: [],
    playerIds: [],
    youthAcademy: { level: 5 },
  }
}

function makeOffer(overrides: Partial<TransferOffer> = {}): TransferOffer {
  return {
    id: 'offer_1',
    playerId: 'player_1',
    fromClubId: 'buyer',
    toClubId: 'seller',
    type: 'permanent',
    fee: 100_000,
    salary: 5_000,
    contractYears: 3,
    status: 'accepted',
    date: '2026-01-01',
    paymentSchedule: [
      { id: 'inst_1', amount: 50_000, dueDate: '2026-01-15' },
      { id: 'inst_2', amount: 50_000, dueDate: '2026-02-15' },
    ],
    ...overrides,
  }
}

describe('transfer payment schedules and obligations', () => {
  it('validates positive amounts, valid ordered dates, and exact fee total', () => {
    expect(
      validatePaymentSchedule(
        [
          { id: '1', amount: 40_000, dueDate: '2026-02-01' },
          { id: '2', amount: 60_000, dueDate: '2026-03-01' },
        ],
        100_000,
        '2026-01-15',
      ).valid,
    ).toBe(true)

    expect(
      validatePaymentSchedule([{ id: '1', amount: 0, dueDate: '2026-02-01' }], 100_000).code,
    ).toBe('invalid_amount')

    expect(
      validatePaymentSchedule([{ id: '1', amount: 100_000, dueDate: '2026-02-30' }], 100_000).code,
    ).toBe('invalid_date')

    expect(
      validatePaymentSchedule(
        [
          { id: '1', amount: 50_000, dueDate: '2026-03-01' },
          { id: '2', amount: 50_000, dueDate: '2026-02-01' },
        ],
        100_000,
      ).code,
    ).toBe('unordered_dates')

    expect(
      validatePaymentSchedule(
        [{ id: '1', amount: 100_000, dueDate: '2026-01-01' }],
        100_000,
        '2026-01-15',
      ).code,
    ).toBe('date_in_past')

    expect(
      validatePaymentSchedule([{ id: '1', amount: 90_000, dueDate: '2026-02-01' }], 100_000).code,
    ).toBe('total_mismatch')
  })

  it('accrues 1% monthly compound interest idempotently and records expenses once', () => {
    const buyer = makeClub('buyer', 10_000)
    const seller = makeClub('seller', 10_000)
    const obligation = buildObligationFromTransfer(
      makeOffer({
        paymentSchedule: [{ id: 'inst_1', amount: 100_000, dueDate: '2026-06-01' }],
      }),
      'tr_1',
      '2026-01-01',
    )

    const month1 = processTransferObligationsForDate({
      obligations: [obligation],
      clubs: [buyer, seller],
      currentDate: '2026-02-01',
      playerClubId: 'buyer',
      careerMode: 'manager',
    })
    expect(getObligationRemainingTotal(month1.obligations[0]!)).toBe(101_000)
    const buyerMonth1 = month1.clubs.find((c) => c.id === 'buyer')!
    expect(buyerMonth1.finances.expenses.filter((e) => e.category === 'Juros de Transferência')).toHaveLength(1)

    // Re-running on same date must not double-accrue
    const repeat = processTransferObligationsForDate({
      obligations: month1.obligations,
      clubs: month1.clubs,
      currentDate: '2026-02-01',
      playerClubId: 'buyer',
      careerMode: 'manager',
    })
    expect(getObligationRemainingTotal(repeat.obligations[0]!)).toBe(101_000)

    // Crossing second monthly boundary compounds 101_000 -> 102_010
    const month2 = processTransferObligationsForDate({
      obligations: repeat.obligations,
      clubs: repeat.clubs,
      currentDate: '2026-03-01',
      playerClubId: 'buyer',
      careerMode: 'manager',
    })
    expect(getObligationRemainingTotal(month2.obligations[0]!)).toBe(102_010)
  })

  it('allows negative balance in manager mode and enforces weekly-wage reserve in coach mode', () => {
    const buyer = makeClub('buyer', 20_000, 15_000)
    const seller = makeClub('seller', 10_000)
    const obligation = buildObligationFromTransfer(
      makeOffer({
        fee: 30_000,
        paymentSchedule: [{ id: 'inst_1', amount: 30_000, dueDate: '2026-01-10' }],
      }),
      'tr_2',
      '2026-01-01',
    )

    const paidManager = payObligationInstallment(obligation, 'inst_1', buyer, seller, '2026-01-10')
    expect(paidManager.debtorClub.finances.balance).toBe(-10_000)
    expect(paidManager.obligation.status).toBe('settled')

    // Coach mode: balance 20k - due 10k = 10k < weeklyWage 15k -> must stay overdue
    const coachObligation = buildObligationFromTransfer(
      makeOffer({
        fee: 10_000,
        paymentSchedule: [{ id: 'inst_1', amount: 10_000, dueDate: '2026-01-10' }],
      }),
      'tr_3',
      '2026-01-01',
    )
    const coachResult = processTransferObligationsForDate({
      obligations: [coachObligation],
      clubs: [buyer, seller],
      currentDate: '2026-01-15',
      playerClubId: 'buyer',
      careerMode: 'coach',
    })
    expect(coachResult.obligations[0]!.status).toBe('overdue')
    expect(coachResult.clubs.find((c) => c.id === 'buyer')!.finances.balance).toBe(20_000)
  })

  it('schedules 2-5 notices before a 90-365 day patience deadline and enforces max 2 renegotiations', () => {
    const buyer = makeClub('buyer', 5_000, 10_000)
    const seller = makeClub('seller', 10_000)
    const obligation = buildObligationFromTransfer(
      makeOffer({
        fee: 50_000,
        paymentSchedule: [{ id: 'inst_1', amount: 50_000, dueDate: '2026-01-10' }],
      }),
      'tr_4',
      '2026-01-01',
    )

    const overdue = processTransferObligationsForDate({
      obligations: [obligation],
      clubs: [buyer, seller],
      currentDate: '2026-01-15',
      playerClubId: 'buyer',
      careerMode: 'manager',
    })
    const obl = overdue.obligations[0]!
    expect(obl.status).toBe('overdue')
    expect(obl.notices.length).toBeGreaterThanOrEqual(2)
    expect(obl.notices.length).toBeLessThanOrEqual(5)
    expect(obl.patienceDeadline).toBeDefined()
    const patienceDays = daysBetweenCareerDates('2026-01-10', obl.patienceDeadline!)
    expect(patienceDays).toBeGreaterThanOrEqual(90)
    expect(patienceDays).toBeLessThanOrEqual(365)

    // Renegotiate twice
    const r1 = renegotiateTransferObligation(
      obl,
      [{ id: 'r1', amount: getObligationRemainingTotal(obl), dueDate: '2026-04-01' }],
      '2026-01-20',
      'user',
    )
    expect(r1.renegotiationCount).toBe(1)
    expect(r1.status).toBe('current')
    expect(r1.notices).toHaveLength(0)

    const r2 = renegotiateTransferObligation(
      r1,
      [{ id: 'r2', amount: getObligationRemainingTotal(r1), dueDate: '2026-05-01' }],
      '2026-01-25',
      'user',
    )
    expect(r2.renegotiationCount).toBe(2)

    expect(() =>
      renegotiateTransferObligation(
        r2,
        [{ id: 'r3', amount: getObligationRemainingTotal(r2), dueDate: '2026-06-01' }],
        '2026-01-30',
        'user',
      ),
    ).toThrow(/Maximum number of renegotiations/)
  })

  it('routes domestic vs international cases, applies transfer bans on adverse rulings, and lifts them when resolved', () => {
    const buyerBra = makeClub('buyer', 5_000, 10_000, 'BRA')
    const sellerBra = makeClub('seller_bra', 10_000, 10_000, 'BRA')
    const sellerArg = makeClub('seller_arg', 10_000, 10_000, 'ARG')

    const domesticObl = buildObligationFromTransfer(
      makeOffer({
        toClubId: 'seller_bra',
        fee: 50_000,
        paymentSchedule: [{ id: 'inst_1', amount: 50_000, dueDate: '2026-01-10' }],
      }),
      'tr_dom',
      '2026-01-01',
    )
    const intlObl = buildObligationFromTransfer(
      makeOffer({
        toClubId: 'seller_arg',
        fee: 50_000,
        paymentSchedule: [{ id: 'inst_1', amount: 50_000, dueDate: '2026-01-10' }],
      }),
      'tr_intl',
      '2026-01-01',
    )

    const afterOverdue = processTransferObligationsForDate({
      obligations: [domesticObl, intlObl],
      clubs: [buyerBra, sellerBra, sellerArg],
      currentDate: '2026-01-15',
      playerClubId: 'buyer',
      careerMode: 'manager',
    })

    const domDeadline = afterOverdue.obligations[0]!.patienceDeadline!
    const intlDeadline = afterOverdue.obligations[1]!.patienceDeadline!
    const maxDeadline = domDeadline > intlDeadline ? domDeadline : intlDeadline

    const filed = processTransferObligationsForDate({
      obligations: afterOverdue.obligations,
      clubs: afterOverdue.clubs,
      currentDate: maxDeadline,
      playerClubId: 'buyer',
      careerMode: 'manager',
    })
    expect(filed.obligations[0]!.legalCase?.jurisdiction).toBe('national_federation')
    expect(filed.obligations[0]!.legalCase?.countryCode).toBe('BRA')
    expect(filed.obligations[1]!.legalCase?.jurisdiction).toBe('fifa')
    expect(getClubTransferBan(filed.obligations, 'buyer').active).toBe(false)

    // Advance past ruling date -> adverse ruling + ban
    const rulingDate = addCareerDays(filed.obligations[0]!.legalCase!.rulingDate, 1)
    const ruled = processTransferObligationsForDate({
      obligations: [filed.obligations[0]!],
      clubs: filed.clubs,
      currentDate: rulingDate,
      playerClubId: 'buyer',
      careerMode: 'manager',
    })
    expect(ruled.obligations[0]!.legalCase?.status).toBe('ruled')
    expect(ruled.obligations[0]!.legalCase?.ruling).toBe('adverse')
    expect(getClubTransferBan(ruled.obligations, 'buyer').active).toBe(true)

    // Renegotiating lifts the ban
    const lifted = renegotiateTransferObligation(
      ruled.obligations[0]!,
      [
        {
          id: 'lift_1',
          amount: getObligationRemainingTotal(ruled.obligations[0]!),
          dueDate: addCareerDays(rulingDate, 30),
        },
      ],
      rulingDate,
      'user',
    )
    expect(getClubTransferBan([lifted], 'buyer').active).toBe(false)
    expect(lifted.legalCase?.status).toBe('closed')
  })
})
