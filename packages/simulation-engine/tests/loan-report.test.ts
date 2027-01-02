import { describe, expect, it } from 'vitest'
import type { DetailedMatch, Player, PositionCode, TransferRecord } from '@eleven/shared-types'
import { createLoanReport, loanStartOf, summarizeLoanSpell } from '../src'
import { loanOfDeal } from '../src/transfer/loans'

function makePlayer(id: string, level: number, extra: Partial<Player> = {}): Player {
  const code: PositionCode = 'ST'
  return {
    id,
    name: id,
    clubId: 'own',
    age: 26,
    gender: 'male',
    nationality: 'BRA',
    dominantFoot: 'right',
    positions: [{ code, familiarity: 100 }],
    attributes: {
      finishing: level,
      passing: level,
      defending: level,
      speed: level,
      physical: level,
      technique: level,
      reflexes: level,
    },
    hidden: { consistency: 60, bigGamePerformance: 60, potential: level },
    fitness: 100,
    morale: 80,
    contractUntil: '2028-12-31',
    salary: 1000,
    value: 1000,
    history: [],
    ...extra,
  }
}

interface Played {
  date: string
  rating?: number
  minutes?: number
  fromBench?: boolean
  competitionId?: string
}

function makeMatch({ date, rating, minutes = 90, fromBench, competitionId = 'league' }: Played) {
  const other = { playerId: 'other', isHome: true, minutesPlayed: 90, goals: 0, assists: 0, yellowCards: 0, redCards: 0, injured: false }
  return {
    id: date,
    competitionId,
    date,
    homeClubId: 'borrower',
    awayClubId: 'rival',
    status: 'simulated',
    events: fromBench
      ? [{ minute: 60, type: 'substitution', clubId: 'borrower', playerId: 'him', relatedPlayerId: 'other', description: '' }]
      : [],
    playerPerformances: [
      other,
      ...(rating === undefined
        ? []
        : [{ ...other, playerId: 'him', minutesPlayed: minutes, goals: 1, rating }]),
    ],
  } as unknown as DetailedMatch
}

const spellOf = (matches: Played[], startedAt?: string) =>
  summarizeLoanSpell('him', 'borrower', matches.map(makeMatch), startedAt)
const days = (count: number, played: Omit<Played, 'date'>) =>
  Array.from({ length: count }, (_, index) => ({
    date: `2026-0${1 + Math.floor(index / 28)}-${String(1 + (index % 28)).padStart(2, '0')}`,
    ...played,
  }))
const reportOf = (spell: ReturnType<typeof spellOf>, player: Player, squad: Player[] = []) =>
  createLoanReport({ spell, player, squad: [player, ...squad], judgingPotential: 100 })

describe('report of a loan that ended', () => {
  it('counts only the official matches since the loan began', () => {
    const spell = spellOf(
      [
        { date: '2025-12-20', rating: 9 },
        { date: '2026-01-10', rating: 7 },
        { date: '2026-01-17', rating: 6, minutes: 30, fromBench: true },
        { date: '2026-01-24' },
        { date: '2026-01-31', rating: 9, competitionId: 'friendly' },
      ],
      '2026-01-05',
    )
    expect(spell).toMatchObject({
      clubMatches: 3,
      appearances: 2,
      starts: 1,
      minutes: 120,
      goals: 2,
      averageRating: 6.5,
    })
  })

  it('finds the first day of a loan that was extended, and not of an older one', () => {
    const move = (date: string, toClubId: string, type = 'loan') =>
      ({ id: date, playerId: 'him', fromClubId: 'own', toClubId, type, fee: 0, date }) as TransferRecord
    const moves = [
      move('2026-12-01', 'borrower'),
      move('2024-01-10', 'borrower'),
      move('2024-12-31', 'own'),
      move('2026-01-15', 'borrower'),
      { ...move('2026-12-20', 'own'), playerId: 'someone' },
    ]
    expect(loanStartOf(moves, 'him', 'borrower')).toBe('2026-01-15')
    expect(loanStartOf([], 'him', 'borrower')).toBeUndefined()
  })

  it('tells the role there by how much he started', () => {
    const him = makePlayer('him', 70)
    const role = (started: number, entered: number, out: number) =>
      reportOf(
        spellOf([
          ...days(started, { rating: 6 }),
          ...days(entered, { rating: 6, fromBench: true }),
          ...days(out, {}),
        ]),
        him,
      ).roleThere
    expect(role(9, 0, 1)).toBe('undisputed')
    expect(role(6, 0, 4)).toBe('starter')
    expect(role(2, 3, 5)).toBe('rotation')
    expect(role(1, 1, 8)).toBe('backup')
    expect(role(0, 0, 10)).toBe('unused')
    expect(role(0, 0, 0)).toBe('noMatches')
  })

  it('judges the average rating against the usual of his role', () => {
    const him = makePlayer('him', 70)
    const performance = (count: number, rating: number) =>
      reportOf(spellOf(days(count, { rating })), him).performance
    expect(performance(20, 6.8)).toBe('excellent')
    expect(performance(20, 6.45)).toBe('good')
    expect(performance(20, 6.2)).toBe('regular')
    expect(performance(20, 5.8)).toBe('poor')
    expect(performance(3, 8)).toBe('tooFew')
    expect(performance(0, 0)).toBe('unused')
  })

  it('tells the role in the squad by who else plays there', () => {
    const spell = spellOf(days(10, { rating: 6 }))
    const rivals = [80, 74, 72, 71].map((level, index) => makePlayer(`r${index}`, level))
    const role = (player: Player, squad = rivals) => reportOf(spell, player, squad)
    expect(role(makePlayer('him', 85)).roleHere).toBe('key')
    expect(role(makePlayer('him', 79))).toMatchObject({ roleHere: 'contender', rank: 2, groupSize: 5 })
    expect(role(makePlayer('him', 73)).roleHere).toBe('backup')
    expect(role(makePlayer('him', 60)).roleHere).toBe('surplus')
    const young = { age: 19, hidden: { consistency: 60, bigGamePerformance: 60, potential: 88 } }
    expect(role(makePlayer('him', 60, young)).roleHere).toBe('prospect')
    expect(role(makePlayer('him', 60)).rivals.map(({ id }) => id)).toEqual(['r0', 'r1', 'r2'])
    const defenders = Array.from({ length: 6 }, (_, index) =>
      makePlayer(`d${index}`, 90, { positions: [{ code: 'CB', familiarity: 100 }] }),
    )
    expect(role(makePlayer('him', 60), defenders).roleHere).toBe('starter')
  })

  it('keeps the level of the arrival when the loan gets more time', () => {
    const deal = { id: 'l', playerId: 'him', fromClubId: 'own', toClubId: 'borrower', startDate: '2026-01-01', endDate: '2026-12-31', salaryShare: 1 }
    const arrival = loanOfDeal(deal, makePlayer('him', 70))
    const grown = makePlayer('him', 76, { clubId: 'borrower', loan: arrival })
    expect(arrival.abilityAtStart).toBeGreaterThan(0)
    expect(loanOfDeal({ ...deal, endDate: '2027-12-31' }, grown).abilityAtStart).toBe(arrival.abilityAtStart)
  })
})
