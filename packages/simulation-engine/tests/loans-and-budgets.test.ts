import { describe, expect, it } from 'vitest'
import type { Club, Match, Player, TransferOffer, Venue } from '@eleven/shared-types'
import {
  averageWeekResult,
  calculateWeeklyFinances,
  canDiscussLoan,
  checkScheduleBudget,
  earlyReturnBlock,
  evaluateLoanOffer,
  getTransferBudgetYear,
  homeMatchesPerWeek,
  loansInProgress,
  offersForClub,
  payrollsByClub,
  planLoanPurchases,
  playersOnPayroll,
  returnBorrowedPlayer,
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

describe('clauses of a loan', () => {
  const owner = { id: 'owner', playerIds: [], aiProfile: { type: 'balanced' } } as unknown as Club
  const rich = {
    id: 'borrower',
    playerIds: ['lent'],
    finances: { balance: 1e9, transferBudget: 1e9 },
  } as unknown as Club
  const borrowed = (loan: Partial<NonNullable<Player['loan']>> = {}) =>
    player('lent', 'borrower', {
      value: 1_000_000,
      age: 25,
      history: [],
      loan: { loanedFromClubId: 'owner', loanUntil: '2026-12-31', ...loan },
    })
  const request = (loan: Partial<NonNullable<TransferOffer['loan']>>) =>
    evaluateLoanOffer(
      { type: 'loan', fee: 0, loan: { salaryShare: 0.25, ...loan } } as TransferOffer,
      player('p', 'owner', { value: 1_000_000, age: 25 }),
      owner,
    )

  it('make the owner more willing, as long as the price is fair', () => {
    expect(request({}).decision).toBe('countered')
    expect(request({ purchase: { type: 'obligation', fee: 1_000_000 } }).decision).toBe('accepted')
    expect(request({ salaryShare: 0.4 }).decision).toBe('countered')
    expect(request({ salaryShare: 0.4, noEarlyReturn: true }).decision).toBe('accepted')
    const cheap = request({ salaryShare: 1, purchase: { type: 'option', fee: 100_000 } })
    expect(cheap.decision).toBe('countered')
    expect(cheap.counterOffer?.loan).toMatchObject({
      salaryShare: 1,
      purchase: { type: 'option', fee: 1_000_000 },
    })
  })

  it('open the talks two months before the end, unless the sale is agreed', () => {
    expect(canDiscussLoan(borrowed(), 'borrower', '2026-10-30')).toBe(false)
    expect(canDiscussLoan(borrowed(), 'borrower', '2026-10-31')).toBe(true)
    expect(canDiscussLoan(borrowed(), 'other', '2026-10-31')).toBe(false)
    const sold = borrowed({ purchase: { type: 'obligation', fee: 1 } })
    expect(canDiscussLoan(sold, 'borrower', '2026-12-01')).toBe(false)
    expect(earlyReturnBlock(sold)).toBe('obligation')
    expect(earlyReturnBlock(borrowed({ noEarlyReturn: true }))).toBe('clause')
    expect(earlyReturnBlock(borrowed())).toBeUndefined()
  })

  it('keep the player at the end when it is an obligation or a good option', () => {
    const plan = (purchase: { type: 'option' | 'obligation'; fee: number }, managed = 'x') =>
      planLoanPurchases({
        managedClubId: managed,
        date: '2027-01-01',
        players: [borrowed({ purchase })],
        clubs: [owner, rich],
        offers: [],
        obligations: [],
      })
    const [option] = plan({ type: 'option', fee: 900_000 })
    expect(option?.player).toMatchObject({ clubId: 'borrower', contractUntil: '2030-01-01' })
    expect(option?.player.loan).toBeUndefined()
    expect(option?.obligations).toMatchObject([
      { debtorClubId: 'borrower', creditorClubId: 'owner', originalFee: 900_000 },
    ])
    expect(plan({ type: 'option', fee: 2_000_000 })).toEqual([])
    // The manager decides on the options of his club
    expect(plan({ type: 'option', fee: 900_000 }, 'borrower')).toEqual([])
    // The debt of an obligation was recorded with the loan
    expect(plan({ type: 'obligation', fee: 2_000_000 }, 'borrower')[0]?.obligations).toEqual([])
  })

  it('forget the deal of a player who was sent back or bought', () => {
    const deal = {
      id: 'old',
      playerId: 'lent',
      fromClubId: 'owner',
      toClubId: 'borrower',
      startDate: '2026-01-01',
      endDate: '2026-12-31',
      salaryShare: 1,
    }
    const offers = [{ status: 'accepted', type: 'loan', loan: deal }] as TransferOffer[]
    expect(loansInProgress(offers, [borrowed()]).map(({ id }) => id)).toEqual(['old'])
    expect(loansInProgress(offers, [player('lent', 'borrower')])).toEqual([])
    const back = returnBorrowedPlayer(borrowed(), owner, rich, '2026-06-01')
    expect(back.player).toMatchObject({ clubId: 'owner' })
    expect(back.player.loan).toBeUndefined()
    expect(back.owner.playerIds).toEqual(['lent'])
    expect(back.borrower.playerIds).toEqual([])
    expect(loansInProgress(offers, [back.player])).toEqual([])
  })
})
