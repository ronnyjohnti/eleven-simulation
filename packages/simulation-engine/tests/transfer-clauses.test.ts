import { describe, expect, it } from 'vitest'
import type { Club, Competition, Match, Player, TransferOffer } from '@eleven/shared-types'
import { planWeek, type WeekSnapshot } from '../src/calendar/planWeek'
import { getContinentalSpots } from '../src/competition/continental'
import { buildSellOnObligation, getActiveClauses, goalsBeforeTransfer } from '../src/transfer/clauses'
import { addCareerDays } from '../src/transfer/dates'
import { buyerAcceptsCounter, evaluateTransferOffer } from '../src/transfer/negotiation'
import { payObligationInstallment } from '../src/transfer/obligations'

const FUNDS = 500_000_000

function makePlayer(overrides: Partial<Player> = {}): Player {
  return {
    id: 'star',
    name: 'Star',
    age: 21,
    gender: 'male',
    nationality: 'BR',
    dominantFoot: 'right',
    positions: [{ code: 'ST', familiarity: 100 }],
    attributes: {
      finishing: 75,
      passing: 75,
      defending: 40,
      speed: 75,
      physical: 75,
      technique: 75,
      reflexes: 20,
    },
    hidden: { consistency: 60, bigGamePerformance: 60, potential: 85 },
    morale: 70,
    fitness: 90,
    contractUntil: '2030-12-31',
    salary: 10_000,
    value: 20_000_000,
    clubId: 'buyer',
    history: [],
    ...overrides,
  }
}

function makeClub(id: string): Club {
  return {
    id,
    name: id,
    shortName: id,
    gender: 'male',
    reputation: 70,
    finances: {
      balance: FUNDS,
      weeklyWage: 0,
      transferBudget: FUNDS,
      operatingRevenue: 0,
      revenues: [],
      expenses: [],
      sponsors: [],
      debts: [],
    },
    stadium: { name: id, capacity: 30_000 },
    tactics: { formation: '4-3-3', style: 'balanced', instructions: [], lineup: [], substitutes: [] },
    aiProfile: { type: 'neutral', spendingAggression: 50, youthFocus: 50, tacticalPreference: 'balanced' },
    staffIds: [],
    playerIds: id === 'buyer' ? ['star'] : [],
    youthAcademy: { level: 8 },
  }
}

const sale = (overrides: Partial<TransferOffer> = {}): TransferOffer => ({
  id: 'sale',
  playerId: 'star',
  fromClubId: 'buyer',
  toClubId: 'mine',
  type: 'permanent',
  fee: 10_000_000,
  salary: 10_000,
  contractYears: 3,
  status: 'accepted',
  date: '2026-03-01',
  goalsBeforeTransfer: { seasonId: '2026', goals: 4 },
  ...overrides,
})

const season = (goals: number, seasonId = '2026', clubId = 'buyer') => ({
  seasonId,
  clubId,
  appearances: 30,
  goals,
  assists: 0,
  averageRating: 7,
})

const week = (overrides: Partial<WeekSnapshot> = {}) =>
  planWeek({
    saveId: 'save',
    playerClubId: 'mine',
    currentDate: '2026-06-01T00:00:00.000Z',
    matches: [],
    competitions: [],
    clubs: ['mine', 'buyer', 'third'].map(makeClub),
    players: [makePlayer()],
    transferOffers: [sale()],
    transferObligations: [],
    ...overrides,
  })

describe('goal bonus', () => {
  const offers = [sale({ bonuses: { goals15: true } })]
  const goals = (total: number, seasonId?: string, clubId?: string) =>
    week({
      transferOffers: offers,
      players: [makePlayer({ history: [season(total, seasonId, clubId)] })],
    }).transferObligationsToPut

  it('counts only the goals scored for the buyer', () => {
    expect(goals(18)).toEqual([])
    expect(goals(19)).toMatchObject([
      { origin: 'goals15', debtorClubId: 'buyer', creditorClubId: 'mine', originalFee: 3_000_000 },
    ])
    expect(goals(15, '2027')).toHaveLength(1)
    expect(goals(30, '2025')).toEqual([])
    expect(goals(30, '2026', 'third')).toEqual([])
  })

  it('is charged once, tells the manager and is really paid', () => {
    const players = [makePlayer({ history: [season(25)] })]
    const first = week({ transferOffers: offers, players })
    const [bonus] = first.transferObligationsToPut
    expect(first.inboxMessages.map(({ text }) => text?.title.key)).toContain(
      'news.transferBonus.receive',
    )
    expect(
      week({ transferOffers: offers, players, transferObligations: [bonus!] })
        .transferObligationsToPut,
    ).toHaveLength(1)

    const paid = week({
      currentDate: '2026-07-10T00:00:00.000Z',
      transferOffers: offers,
      players,
      transferObligations: [bonus!],
    })
    expect(paid.transferObligationsToPut[0]!.status).toBe('settled')
    const revenue = paid.updatedClubs
      .find(({ id }) => id === 'mine')!
      .finances.revenues.find(({ category }) => category === 'transfer')
    expect(revenue?.amount).toBeGreaterThanOrEqual(3_000_000)
    expect(revenue?.text?.key).toBe('finances.entries.transferBonus')
  })

  it('ends with the first contract, or when the player leaves', () => {
    const player = makePlayer()
    const clauses = (date: string, clubId = 'buyer') =>
      getActiveClauses(offers, [{ ...player, clubId }], [], date).length
    expect(clauses('2029-02-01')).toBe(1)
    expect(clauses('2029-04-01')).toBe(0)
    expect(clauses('2026-06-01', 'third')).toBe(0)
  })

  it('records where the season of the player was at the sale', () => {
    expect(goalsBeforeTransfer(makePlayer({ history: [season(9, '2025'), season(3)] }))).toEqual({
      seasonId: '2026',
      goals: 3,
    })
  })
})

describe('continental bonus', () => {
  const clubIds = ['buyer', 'mine', 'third']
  const league = {
    id: 'league',
    type: 'league',
    clubIds,
    seasonId: '2026',
    rounds: [],
    rules: { pointsForWin: 3, promotionSpots: 0, relegationSpots: 0 },
  } as unknown as Competition
  const match = (homeGoals: number, status: Match['status'], date: string) =>
    ({
      id: `m_${date}`,
      competitionId: 'league',
      homeClubId: 'buyer',
      awayClubId: 'mine',
      date,
      status,
      result: { homeGoals, awayGoals: 1 },
    }) as unknown as Match
  const charged = (...matches: Match[]) =>
    week({
      competitions: [league],
      matches,
      transferOffers: [sale({ bonuses: { championsLeague: true } })],
    }).transferObligationsToPut.length

  it('uses a default number of places only in the first division', () => {
    expect(getContinentalSpots(league)).toBe(1)
    expect(getContinentalSpots({ ...league, tier: 2 })).toBe(0)
    expect(
      getContinentalSpots({ ...league, rules: { ...league.rules, continentalSpots: 0 } }),
    ).toBe(0)
  })

  it('is charged when the buyer finishes the league in one of the places', () => {
    const played = '2026-05-20T00:00:00.000Z'
    expect(charged(match(2, 'simulated', played))).toBe(1)
    expect(charged(match(0, 'simulated', played))).toBe(0)
    expect(
      charged(match(2, 'simulated', played), match(2, 'scheduled', '2026-12-01T00:00:00.000Z')),
    ).toBe(0)
    expect(charged(match(2, 'simulated', '2026-02-01T00:00:00.000Z'))).toBe(0)
  })
})

describe('sell-on', () => {
  const offers = [sale({ sellOnClause: 20 })]
  const schedule = [
    { id: 'a', amount: 10_000_000, dueDate: '2027-01-10' },
    { id: 'b', amount: 5_000_000, dueDate: '2028-01-10' },
  ]

  it('takes the percentage from the profit, on the dates of the new sale', () => {
    const debt = buildSellOnObligation(offers, makePlayer(), {
      fee: 15_000_000,
      schedule,
      date: '2027-01-10',
    })
    expect(debt).toMatchObject({ origin: 'sellOn', debtorClubId: 'buyer', creditorClubId: 'mine' })
    expect(debt!.originalFee).toBe(1_000_000)
    expect(debt!.installments.map(({ dueDate }) => dueDate)).toEqual(['2027-01-10', '2028-01-10'])
    expect(
      buildSellOnObligation(offers, makePlayer(), { fee: 9_000_000, schedule, date: '2027-01-10' }),
    ).toBeUndefined()

    const paid = payObligationInstallment(
      debt!,
      debt!.installments[0]!.id,
      makeClub('buyer'),
      makeClub('mine'),
      '2027-01-10',
    )
    expect(paid.creditorClub.finances.balance - FUNDS).toBe(paid.amountPaid)
  })

  it('comes true because clubs of the computer resell the player', () => {
    const resales = Array.from({ length: 200 }, (_, index) =>
      week({
        currentDate: `${addCareerDays('2027-01-01', index * 7)}T00:00:00.000Z`,
        transferOffers: offers,
      }),
    ).filter((patch) => patch.transfersToPut.length > 0)
    expect(resales.length).toBeGreaterThan(0)
    expect(resales.length).toBeLessThan(20)

    const patch = resales[0]!
    expect(patch.transfersToPut).toMatchObject([{ fromClubId: 'buyer', toClubId: 'third' }])
    expect(patch.updatedPlayers[0]!.clubId).toBe('third')
    expect(patch.updatedClubs.find(({ id }) => id === 'buyer')!.playerIds).toEqual([])
    expect(patch.updatedClubs.find(({ id }) => id === 'third')!.playerIds).toEqual(['star'])
    expect(patch.transferObligationsToPut.map(({ origin }) => origin)).toEqual([
      undefined,
      'sellOn',
    ])
    expect(patch.inboxMessages.map(({ text }) => text?.title.key)).toContain('news.resale.title')
    // The clause was for one sale only
    expect(
      getActiveClauses([...offers, ...patch.transferOffersToPut], patch.updatedPlayers, [], '2028-01-01'),
    ).toEqual([])
  })

  it('does not resell who has just arrived', () => {
    for (let index = 0; index < 25; index++) {
      const currentDate = `${addCareerDays('2026-03-01', index * 7)}T00:00:00.000Z`
      expect(week({ currentDate, transferOffers: offers }).transfersToPut).toEqual([])
    }
  })
})

describe('weight of the clauses in the negotiation', () => {
  const player = makePlayer({ value: 10_000_000 })

  it('makes the buyer refuse a fee it would pay without them', () => {
    const accepts = (terms: Partial<TransferOffer>) =>
      buyerAcceptsCounter(makeClub('buyer'), [], sale({ fee: 15_500_000, ...terms }), player)
    expect(accepts({})).toBe(true)
    expect(accepts({ sellOnClause: 25 })).toBe(false)
    expect(accepts({ bonuses: { goals15: true } })).toBe(false)
  })

  it('makes the seller take a lower fee, up to a limit', () => {
    const answer = (fee: number, terms: Partial<TransferOffer> = {}) =>
      evaluateTransferOffer(sale({ fee, ...terms }), player, makeClub('mine'), makeClub('buyer'))
    const all = { sellOnClause: 25, bonuses: { goals15: true, championsLeague: true } }
    expect(answer(9_500_000).decision).toBe('countered')
    expect(answer(9_500_000, all).decision).toBe('accepted')
    expect(answer(7_500_000, all)).toMatchObject({
      decision: 'countered',
      counterOffer: { fee: expect.any(Number) },
    })
    expect(answer(4_000_000, all).decision).toBe('rejected')
  })
})
