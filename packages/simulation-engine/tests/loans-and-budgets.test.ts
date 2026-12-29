import { describe, expect, it } from 'vitest'
import type { Club, Match, Player, TransferOffer, Venue } from '@eleven/shared-types'
import {
  averageWeekResult,
  calculateWeeklyFinances,
  checkScheduleBudget,
  getTransferBudgetYear,
  homeMatchesPerWeek,
  loansInProgress,
  offersForClub,
  payrollsByClub,
  playersOnPayroll,
  tenantRent,
  wagePaidBy,
  withAgreedRents,
} from '../src'

const player = (id: string, clubId: string, extra: Partial<Player> = {}) =>
  ({ id, clubId, salary: 10_000, ...extra }) as Player
const lent = player('lent', 'borrower', {
  loan: { loanedFromClubId: 'owner', loanUntil: '2026-12-31', wageSharePercentage: 40 },
})

describe('loans', () => {
  it('share the wage between the two clubs as agreed', () => {
    expect(wagePaidBy(lent, 'borrower')).toBe(4000)
    expect(wagePaidBy(lent, 'owner')).toBe(6000)
    const squad = [lent, player('own', 'owner'), player('other', 'borrower')]
    expect(playersOnPayroll(squad, 'owner').map(({ id }) => id)).toEqual(['lent', 'own'])
    const wages = (clubId: string) =>
      payrollsByClub(squad)
        .get(clubId)!
        .reduce((sum, item) => sum + wagePaidBy(item, clubId), 0)
    expect(wages('owner')).toBe(16_000)
    expect(wages('borrower')).toBe(14_000)
  })

  it('leave the borrower without a say in the offers for the player', () => {
    const offer = (playerId: string) =>
      ({ id: playerId, playerId, toClubId: 'borrower', status: 'pending' }) as TransferOffer
    const offers = [offer('lent'), offer('other'), offer('gone')]
    const squad = [lent, player('other', 'borrower'), player('gone', 'third')]
    expect(offersForClub(offers, squad, 'borrower').map(({ id }) => id)).toEqual(['other'])
  })

  it('count the ones that came with the database', () => {
    expect(loansInProgress([], [lent, player('own', 'owner')])).toMatchObject([
      { playerId: 'lent', fromClubId: 'owner', toClubId: 'borrower', endDate: '2026-12-31' },
    ])
  })
})

describe('budget of the next seasons', () => {
  const club = {
    id: 'club',
    reputation: 60,
    stadium: { name: 'S', capacity: 20_000 },
    finances: { balance: 0, transferBudget: 1000, sponsors: [], debts: [], operatingRevenue: 90_000 },
  } as unknown as Club

  it('adds the result of a year to the budget of this season', () => {
    const outlook = { year: 2026, yearlyResult: 500 }
    expect(getTransferBudgetYear(club, [], 2026, outlook).budget).toBe(1000)
    expect(getTransferBudgetYear(club, [], 2027, outlook).budget).toBe(1500)
    const losses = { year: 2026, yearlyResult: -5000 }
    expect(getTransferBudgetYear(club, [], 2027, losses).budget).toBe(0)
    const schedule = [{ id: 'a', amount: 1400, dueDate: '2027-02-01' }]
    expect(checkScheduleBudget(club, [], schedule, outlook)[0]?.fits).toBe(true)
    expect(checkScheduleBudget(club, [], schedule)[0]?.fits).toBe(false)
  })

  it('averages the weeks with and without a home match', () => {
    const date = '2026-01-01'
    const matches = Array.from({ length: 12 }, (_, week) => ({
      homeClubId: week % 3 === 0 ? 'club' : 'other',
      awayClubId: week % 3 === 0 ? 'other' : 'club',
      date: new Date(Date.UTC(2026, 0, 1 + week * 7)).toISOString().slice(0, 10),
      status: 'scheduled',
    })) as Match[]
    const share = homeMatchesPerWeek('club', matches, date)
    const week = (homeMatch: boolean) =>
      calculateWeeklyFinances(club, [player('p', 'club')], { date, homeMatch }).netChange
    expect(averageWeekResult({ club, players: [player('p', 'club')], matches, date })).toBeCloseTo(
      week(true) * share + week(false) * (1 - share),
      -1,
    )
    // The end of a season does not decide the budget of the next one
    const usual = averageWeekResult({ club, players: [], matches: [], date })
    expect(averageWeekResult({ club, players: [], matches: matches.slice(0, 2), date })).toBe(usual)
  })
})

describe('rent of a stadium', () => {
  const venue = (yearlyRent: number) =>
    ({
      id: 'v',
      name: 'V',
      capacity: 1000,
      yearlyRent,
      owner: { type: 'club', clubId: 'owner' },
    }) as Venue
  const club = (id: string, stadiumId = 'v') => ({ id, stadiumId }) as Club

  it('changes only for who comes after the new price', () => {
    const before = { clubs: [club('tenant'), club('newcomer', 'other')], venues: [venue(100)] }
    const once = withAgreedRents(before, [club('tenant'), club('newcomer')], [venue(900)])
    expect(once.map((item) => tenantRent(item, venue(900)))).toEqual([100, 900])
    // A second change keeps what each one agreed
    const twice = withAgreedRents({ clubs: once, venues: [venue(900)] }, once, [venue(50)])
    expect(twice.map((item) => tenantRent(item, venue(50)))).toEqual([100, 900])
    // Who leaves and comes back pays the price of the day
    const back = withAgreedRents({ clubs: [club('tenant', 'other')], venues: [venue(50)] }, [twice[0]!], [venue(50)])
    expect(tenantRent(back[0]!, venue(50))).toBe(50)
  })
})
