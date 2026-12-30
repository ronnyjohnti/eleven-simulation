import { describe, expect, it } from 'vitest'
import type { Club, Player, TransferOffer } from '@eleven/shared-types'
import {
  canSignPreContract,
  clauseWageFactor,
  evaluatePlayerInterest,
  evaluatePreContract,
  evaluateTransferOffer,
  generateAIOffers,
  getActiveClauses,
  getPreContractDemand,
  isContractLengthValid,
  paysReleaseClause,
  planContractExpiries,
  planPreContracts,
} from '../src'

const club = (id: string, reputation = 70, type: Club['aiProfile']['type'] = 'buyer') =>
  ({
    id,
    name: id,
    reputation,
    countryCode: 'BRA',
    playerIds: [] as string[],
    finances: { balance: 500_000_000, transferBudget: 500_000_000 },
    aiProfile: { type, spendingAggression: 70 },
  }) as unknown as Club

const player = (id: string, clubId: string, overrides: Partial<Player> = {}): Player => ({
  id,
  name: id,
  age: 26,
  gender: 'male',
  nationality: 'BRA',
  dominantFoot: 'right',
  positions: [{ code: 'CM', familiarity: 100 }],
  attributes: {
    finishing: 70, passing: 70, defending: 70, speed: 70, physical: 70, technique: 70, reflexes: 70,
  },
  hidden: { consistency: 10, bigGamePerformance: 10, potential: 75 },
  morale: 70,
  fitness: 100,
  contractUntil: '2026-12-31',
  salary: 10_000,
  value: 5_000_000,
  clubId,
  history: [],
  ...overrides,
})

describe('pre-contracts', () => {
  it('opens in the last six months, for clubs that do not have him', () => {
    const target = player('p', 'cpu')
    expect(canSignPreContract(target, 'me', '2026-06-29')).toBe(false)
    expect(canSignPreContract(target, 'me', '2026-07-01T00:00:00.000Z')).toBe(true)
    expect(canSignPreContract(target, 'cpu', '2026-07-01')).toBe(false)
    expect(canSignPreContract(target, 'me', '2027-01-01')).toBe(false)
    const preContract = { clubId: 'x', salary: 1, contractUntil: '2028-12-31', signedAt: '2026-08-01' }
    expect(canSignPreContract({ ...target, preContract }, 'me', '2026-09-01')).toBe(false)
  })

  it('counts the new contract from the end of the one in progress', () => {
    const [target, buyer] = [player('p', 'cpu'), club('me')]
    const salary = getPreContractDemand(target, buyer, '2026-08-01')
    const sign = (contractUntil: string, wage = salary, owner = club('cpu')) =>
      evaluatePreContract(target, buyer, owner, { salary: wage, contractUntil }, '2026-08-01')
    expect(sign('2029-12-31')).toEqual({ accepted: true, newContractUntil: '2029-12-31' })
    expect(sign('2027-03-31').accepted).toBe(false)
    expect(sign('2029-12-31', salary / 2).requestedSalary).toBe(salary)
    expect(sign('2029-12-31', salary, club('cpu', 95)).accepted).toBe(false)
  })

  it('moves the player for free on the day the contract ends', () => {
    const preContract = {
      clubId: 'me',
      salary: 12_000,
      contractUntil: '2029-12-31',
      releaseClause: 9_000_000,
      signedAt: '2026-08-01',
    }
    const bound = player('p', 'cpu', { preContract, shirtNumber: 10 })
    const week = {
      saveId: 's',
      managedClubId: 'me',
      isManagedByHand: true,
      clubs: [{ ...club('cpu'), playerIds: ['p', 'q'] }, club('me')],
      players: [bound],
      borrowedIds: new Set<string>(),
    }
    const early = planContractExpiries({ ...week, currentDate: '2026-12-20', date: '2026-12-27' })
    expect(early.players).toEqual([])
    const { players, clubs, records, messages } = planContractExpiries({
      ...week,
      currentDate: '2026-12-27',
      date: '2027-01-03',
    })
    expect(players[0]).toMatchObject({
      clubId: 'me',
      salary: 12_000,
      contractUntil: '2029-12-31',
      releaseClause: 9_000_000,
    })
    expect(players[0]).not.toHaveProperty('preContract')
    expect(players[0]).not.toHaveProperty('shirtNumber')
    expect(clubs.map(({ id, playerIds }) => [id, playerIds])).toEqual([
      ['cpu', ['q']],
      ['me', ['p']],
    ])
    expect(records).toMatchObject([{ fromClubId: 'cpu', toClubId: 'me', fee: 0 }])
    expect(messages[0]!.text!.title.key).toBe('news.preContractsJoined.title')
  })

  it('makes the clubs of the computer renew before the last six months', () => {
    const squad = Array.from({ length: 25 }, (_, index) => player(`p${index}`, 'cpu'))
    const { players } = planContractExpiries({
      saveId: 's',
      managedClubId: 'me',
      isManagedByHand: true,
      currentDate: '2026-06-28',
      date: '2026-07-05',
      clubs: [club('cpu'), club('me')],
      players: squad,
      borrowedIds: new Set(),
    })
    expect(players.length).toBeGreaterThan(18)
    expect(players.every(({ clubId }) => clubId === 'cpu')).toBe(true)
    expect(players.every(({ contractUntil }) => contractUntil === '2029-12-31')).toBe(true)
  })

  it('lets other clubs take the players the manager did not renew with', () => {
    const own = [player('ending', 'me'), player('long', 'me', { contractUntil: '2028-12-31' })]
    const rival = Array.from({ length: 20 }, (_, i) =>
      player(`r${i}`, 'cpu', { positions: [{ code: 'CB', familiarity: 100 }] }),
    )
    const signed = Array.from({ length: 24 }, (_, week) =>
      planPreContracts({
        saveId: 's',
        managedClubId: 'me',
        date: `2026-${String(7 + Math.floor(week / 4)).padStart(2, '0')}-${String(1 + (week % 4) * 7).padStart(2, '0')}`,
        clubs: [club('me'), club('cpu')],
        players: [...own, ...rival],
        unavailableIds: new Set(),
      }),
    ).flatMap((result) => result.players)
    expect(signed.length).toBeGreaterThan(0)
    expect(signed.length).toBeLessThan(8)
    expect(new Set(signed.map(({ id }) => id))).toEqual(new Set(['ending']))
    expect(signed[0]!.preContract).toMatchObject({ clubId: 'cpu', contractUntil: '2028-12-31' })
  })
})

describe('terms with the player', () => {
  it('agrees on the end by the month, from half a year to five years', () => {
    expect(isContractLengthValid('2026-01-15', '2026-06-30')).toBe(false)
    expect(isContractLengthValid('2026-01-15', '2026-07-31')).toBe(true)
    expect(isContractLengthValid('2026-01-15', '2031-01-31')).toBe(true)
    expect(isContractLengthValid('2026-01-15', '2031-02-28')).toBe(false)
  })

  it('asks for more when the release clause ties him down', () => {
    const target = player('p', 'cpu')
    expect(clauseWageFactor(target)).toBe(1)
    expect(clauseWageFactor(target, 6_000_000)).toBeLessThan(1)
    expect(clauseWageFactor(target, 12_000_000)).toBe(1)
    expect(clauseWageFactor(target, 500_000_000)).toBe(1.25)
    expect(evaluatePlayerInterest(target, club('me'), 12_000).interested).toBe(true)
    expect(evaluatePlayerInterest(target, club('me'), 11_000, 500_000_000).interested).toBe(false)
  })

  it('sells for the release clause, and nobody of the computer offers more', () => {
    const target = player('p', 'me', { releaseClause: 3_000_000 })
    const offer = { type: 'permanent', fee: 3_000_000 } as TransferOffer
    expect(paysReleaseClause(offer, target)).toBe(true)
    expect(evaluateTransferOffer(offer, target, club('me'), club('cpu')).decision).toBe('accepted')
    const offers = [1, 2, 3, 4].flatMap((seed) =>
      generateAIOffers([club('me'), club('cpu')], [target], seed, '2026-01-10', 'me'),
    )
    expect(offers.map(({ fee }) => fee)).toEqual([3_000_000, 3_000_000, 3_000_000, 3_000_000])
  })

  it('keeps the value chosen for each bonus, and the usual one of older saves', () => {
    const offer = {
      id: 'o', playerId: 'p', fromClubId: 'cpu', toClubId: 'me', type: 'permanent', fee: 1,
      salary: 1, contractYears: 3, contractUntil: '2027-06-30', status: 'accepted', date: '2026-01-01',
      bonuses: { goals15: 800_000, championsLeague: true },
    } as TransferOffer
    const clauses = getActiveClauses([offer], [player('p', 'cpu')], [], '2026-02-01')
    expect(clauses.map(({ type, value, expiresAt }) => [type, value, expiresAt])).toEqual([
      ['championsLeague', 5_000_000, '2027-06-30'],
      ['goals15', 800_000, '2027-06-30'],
    ])
  })
})
