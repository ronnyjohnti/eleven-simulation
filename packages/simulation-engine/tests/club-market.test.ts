import { describe, expect, it } from 'vitest'
import type { Club, Competition, Player, PositionCode } from '@eleven/shared-types'
import { planClubMarket, type ClubDeal } from '../src/transfer/clubMarket'
import { describeClubMarket } from '../src/transfer/marketNews'
import { temperedPotential } from '../src/training/potential'

const POSITIONS: PositionCode[] = [
  'GK', 'GK', 'GK', 'CB', 'CB', 'CB', 'CB', 'LB', 'LB', 'RB', 'RB', 'CDM', 'CDM', 'CM', 'CM', 'CM',
  'LW', 'LW', 'RW', 'RW', 'CAM', 'CAM', 'ST', 'ST', 'ST',
]
const TODAY = '2026-07-06T00:00:00.000Z'

const makePlayer = (clubId: string, index: number, level: number): Player =>
  ({
    id: `${clubId}-${index}`,
    name: `${clubId} ${index}`,
    age: 25,
    positions: [{ code: POSITIONS[index % POSITIONS.length]!, familiarity: 100 }],
    attributes: {
      finishing: level, passing: level, defending: level, speed: level, physical: level,
      technique: level, reflexes: level,
    },
    hidden: { consistency: 50, injuryProneness: 50, professionalism: 50, potential: level },
    morale: 80,
    fitness: 100,
    contractUntil: '2029-12-31',
    salary: 1000,
    value: 1_000_000,
    clubId,
    history: [],
  }) as unknown as Player

const makeSquad = (clubId: string, level: number, size = 25) =>
  Array.from({ length: size }, (_, index) => makePlayer(clubId, index, level + (index % 3)))

const makeClub = (id: string, reputation: number, budget: number): Club =>
  ({
    id,
    name: id,
    countryCode: 'BRA',
    reputation,
    aiProfile: { type: 'buyer', spendingAggression: 100, youthFocus: 50, tacticalPreference: 'balanced' },
    finances: { balance: budget * 3, transferBudget: budget },
    playerIds: [],
  }) as unknown as Club

const clubs = [
  makeClub('big', 80, 20_000_000),
  makeClub('middle', 70, 5_000_000),
  makeClub('small', 60, 1_000_000),
  makeClub('mine', 70, 20_000_000),
]
const players = [
  ...makeSquad('big', 60),
  ...makeSquad('middle', 64),
  ...makeSquad('small', 62),
  ...makeSquad('mine', 64),
]

const market = (date: string, change: Partial<Parameters<typeof planClubMarket>[0]> = {}) =>
  planClubMarket({
    saveId: 'save',
    managedClubId: 'mine',
    date,
    clubs,
    players,
    unavailableIds: new Set(),
    canRegister: () => true,
    ...change,
  })

/** The same squads in many different weeks, since not every club looks for someone in each one. */
const weeks = Array.from({ length: 40 }, (_, index) =>
  new Date(Date.parse(TODAY) + index * 7 * 86_400_000).toISOString(),
)
const allDeals = (change: Parameters<typeof market>[1] = {}) =>
  weeks.flatMap((date) => market(date, change).deals)

describe('market between clubs of the computer', () => {
  it('moves players with a new contract, and never those of the manager', () => {
    const deals = allDeals()
    expect(deals.length).toBeGreaterThan(0)
    for (const { player, record } of deals) {
      expect([record.fromClubId, record.toClubId]).not.toContain('mine')
      expect(player.clubId).toBe(record.toClubId)
      expect(player.joinedAt).toBe(record.date)
      expect(player.contractUntil > record.date).toBe(true)
      expect(record.fee).toBeGreaterThan(0)
    }
  })

  it('takes from the buyer what it gives to the seller', () => {
    const date = weeks.find((week) => market(week).deals.length === 1)!
    const { deals, clubs: changed } = market(date)
    const { record } = deals[0]!
    const balance = (list: Club[], id: string) => list.find((club) => club.id === id)!.finances.balance
    expect(balance(clubs, record.toClubId) - balance(changed, record.toClubId)).toBe(record.fee)
    expect(balance(changed, record.fromClubId) - balance(clubs, record.fromClubId)).toBe(record.fee)
  })

  it('never spends more than the budget of the year', () => {
    for (const { record } of allDeals()) {
      const buyer = clubs.find(({ id }) => id === record.toClubId)!
      expect(record.fee).toBeLessThanOrEqual(buyer.finances.transferBudget)
    }
  })

  it('does nothing with the window closed', () => {
    expect(allDeals({ canRegister: () => false })).toEqual([])
  })

  it('leaves alone who has just arrived or is in a negotiation', () => {
    const settled = players.map((player) => ({ ...player, joinedAt: '2026-06-01' }))
    expect(allDeals({ players: settled })).toEqual([])
    expect(allDeals({ unavailableIds: new Set(players.map(({ id }) => id)) })).toEqual([])
  })

  it('does not empty a small squad', () => {
    const short = clubs.slice(0, 3).flatMap(({ id }, index) => makeSquad(id, 60 + index * 2, 21))
    expect(allDeals({ players: short })).toEqual([])
  })
})

describe('news of the market', () => {
  const deal = (from: string, to: string, fee: number, index: number): ClubDeal => ({
    player: makePlayer(to, index, 70),
    record: {
      id: `deal-${index}`, playerId: `${to}-${index}`, fromClubId: from, toClubId: to,
      type: 'permanent', fee, date: '2026-07-06',
    },
  })
  const describeDeals = (deals: ClubDeal[]) =>
    describeClubMarket(deals, {
      managedClubId: 'mine',
      date: TODAY,
      clubs: new Map(clubs.map((club) => [club.id, club])),
      players: new Map(players.map((player) => [player.id, player])),
      competitions: [
        { id: 'league', type: 'league', seasonId: '2026', clubIds: ['mine', 'big'] },
      ] as unknown as Competition[],
    })

  it('tells the biggest deal of the league of the manager', () => {
    const message = describeDeals([
      deal('middle', 'big', 900_000, 1),
      deal('big', 'middle', 2_000_000, 2),
      deal('middle', 'small', 9_000_000, 3),
    ])
    expect(message?.text?.title).toMatchObject({
      params: { player: { name: 'middle 2' }, to: { entity: 'club', name: 'middle' } },
    })
  })

  it('stays silent about small deals and other leagues', () => {
    expect(describeDeals([deal('middle', 'big', 10_000, 1)])).toBeNull()
    expect(describeDeals([deal('middle', 'small', 9_000_000, 1)])).toBeNull()
  })
})

describe('potential of the best players', () => {
  it('leaves modest talents as they are and halves what is above the hard level', () => {
    expect(temperedPotential(55, 64)).toBe(64)
    expect(temperedPotential(60, 88)).toBeLessThan(88)
    expect(temperedPotential(80, 90)).toBeGreaterThanOrEqual(80)
  })
})
