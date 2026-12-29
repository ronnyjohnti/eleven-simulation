import { describe, expect, it } from 'vitest'
import type { Club, Competition, ManagerStatus, Player, Standing } from '@eleven/shared-types'
import {
  getTransferWindow,
  injuryLength,
  leagueReputationChanges,
  planContractExpiries,
  reviewManagerSeason,
  reviewManagerWeek,
  transferWindowsOf,
} from '../src'

const club = (id: string, reputation = 70, balance = 1_000_000): Club => ({
  id,
  name: id,
  shortName: id,
  countryCode: 'BRA',
  gender: 'male',
  reputation,
  finances: {
    balance,
    weeklyWage: 0,
    transferBudget: 0,
    revenues: [],
    expenses: [],
    sponsors: [],
    debts: [],
  },
  stadium: { name: id, capacity: 20_000 },
  tactics: { formation: '4-3-3', style: 'balanced', instructions: [], lineup: [], substitutes: [] },
  aiProfile: { type: 'neutral', spendingAggression: 50, youthFocus: 50, tacticalPreference: '' },
  staffIds: [],
  playerIds: [],
  youthAcademy: { level: 5 },
})

const player = (id: string, clubId: string, contractUntil: string, level = 60, age = 26): Player => ({
  id,
  name: id,
  age,
  gender: 'male',
  nationality: 'BRA',
  dominantFoot: 'right',
  positions: [{ code: 'CM', familiarity: 100 }],
  attributes: {
    finishing: level,
    passing: level,
    defending: level,
    speed: level,
    physical: level,
    technique: level,
    reflexes: level,
  },
  hidden: { consistency: 60, bigGamePerformance: 60, potential: 80 },
  morale: 70,
  fitness: 90,
  contractUntil,
  salary: 10_000,
  value: 1_000_000,
  clubId,
  history: [],
})

const row = (clubId: string, played = 20): Standing => ({
  clubId,
  played,
  won: 0,
  drawn: 0,
  lost: 0,
  goalsFor: 0,
  goalsAgainst: 0,
  points: 0,
})

const league = (clubIds: string[], season?: { start: string; lastMatch: string }): Competition => ({
  id: 'l',
  name: 'l',
  type: 'league',
  gender: 'male',
  country: 'BRA',
  seasonId: '2026',
  clubIds,
  rounds: [],
  standings: clubIds.map((id) => row(id)),
  rules: {
    teamCount: clubIds.length,
    foreignPlayerLimit: null,
    transferWindows: [],
    promotionSpots: 0,
    relegationSpots: 0,
    pointsForWin: 3,
    ...(season ? { season } : {}),
  },
})

describe('contracts', () => {
  const week = {
    saveId: 's',
    managedClubId: 'me',
    isManagedByHand: true,
    currentDate: '2026-12-27T00:00:00.000Z',
    date: '2027-01-03T00:00:00.000Z',
    clubs: [{ ...club('me'), playerIds: ['ends', 'late', 'soon', 'lent'] }],
    borrowedIds: new Set(['lent']),
  }

  it('takes from the manager who did not renew, and warns about the next ones', () => {
    const result = planContractExpiries({
      ...week,
      players: [
        player('ends', 'me', '2026-12-31'),
        player('late', 'me', '2026-06-30'), // From before the game looked at contracts
        player('soon', 'me', '2027-06-30'), // 178 days left
        player('lent', 'me', '2026-12-31'),
      ],
    })
    const byId = new Map(result.players.map((item) => [item.id, item]))
    expect(byId.get('ends')).toMatchObject({ clubId: null, freeSince: week.date })
    expect(byId.get('late')).toMatchObject({ clubId: 'me', contractUntil: '2027-07-03' })
    expect(byId.has('lent')).toBe(false)
    expect(result.clubs[0]!.playerIds).toEqual(['late', 'soon', 'lent'])
    expect(result.messages.map(({ text }) => text?.subtitle?.params)).toMatchObject([
      { players: { list: [{ entity: 'player', id: 'ends' }] } },
      { players: { list: [{ entity: 'player', id: 'soon' }] } },
    ])
    const later = planContractExpiries({
      ...week,
      players: [player('soon', 'me', '2027-06-30')],
      currentDate: '2026-12-30T00:00:00.000Z',
    })
    expect(later.messages).toHaveLength(1)
  })

  it('makes the clubs of the computer renew with most, and never empties a squad', () => {
    const squad = Array.from({ length: 40 }, (_, index) =>
      player(`p${index}`, 'cpu', '2026-12-31', 40 + index),
    )
    const result = planContractExpiries({ ...week, clubs: [club('cpu')], players: squad })
    const left = result.players.filter(({ clubId }) => !clubId)
    expect(left.length).toBeGreaterThan(3)
    expect(left.length).toBeLessThanOrEqual(18)
    const kept = result.players.filter(({ clubId }) => clubId)
    expect(kept.every(({ contractUntil }) => contractUntil > '2027-06')).toBe(true)

    const small = planContractExpiries({ ...week, clubs: [club('cpu')], players: squad.slice(0, 20) })
    expect(small.players.every(({ clubId }) => clubId === 'cpu')).toBe(true)
  })
})

describe('injuries', () => {
  it('last from one match to most of a season, and the short ones are the usual', () => {
    const lengths = Array.from({ length: 500 }, (_, index) => injuryLength(`m${index}`, 'p'))
    expect(Math.min(...lengths)).toBe(1)
    expect(Math.max(...lengths)).toBeGreaterThan(20)
    expect(lengths.filter((length) => length <= 5).length).toBeGreaterThan(300)
  })
})

describe('transfer window', () => {
  it('opens and closes by the calendar of the league', () => {
    const brazil = transferWindowsOf(league(['a']))
    expect(getTransferWindow(brazil, '2026-02-01')).toEqual({ isOpen: true, changesOn: '2026-03-05' })
    expect(getTransferWindow(brazil, '2026-10-01')).toEqual({ isOpen: false, changesOn: '2027-01-01' })
    const europe = transferWindowsOf(league(['a'], { start: '07-01', lastMatch: '05-24' }))
    expect(getTransferWindow(europe, '2026-03-01')).toEqual({ isOpen: false, changesOn: '2026-06-15' })
    // One that passes the end of the year
    const wraps = [{ start: '12-15', end: '01-31' }]
    expect(getTransferWindow(wraps, '2026-12-20')).toEqual({ isOpen: true, changesOn: '2027-01-31' })
  })
})

describe('the job of the manager', () => {
  const ids = Array.from({ length: 20 }, (_, index) => `c${index}`)
  const context = (position: number, balance = 1_000_000, status: ManagerStatus = {}) => {
    const order = ids.filter((id) => id !== 'c0')
    order.splice(position - 1, 0, 'c0')
    return {
      saveId: 's',
      date: '2026-08-02T00:00:00.000Z',
      careerMode: 'manager' as const,
      managedClubId: 'c0',
      clubs: ids.map((id, index) => club(id, 88 - index * 2, id === 'c0' ? balance : 0)),
      competitions: [league(order)],
      status,
    }
  }
  const weeks = (count: number, position: number, balance?: number) => {
    const news: string[] = []
    let status: ManagerStatus = {}
    for (let week = 0; week < count && !status.dismissal; week++) {
      const update = reviewManagerWeek(context(position, balance, status))
      status = update.status
      news.push(...update.messages.map(({ text }) => text!.title.key))
    }
    return { status, news }
  }

  it('is safe with the goal reached', () => {
    const { status } = weeks(40, 2)
    expect(status.dismissal).toBeUndefined()
    expect(status.board!.confidence).toBeGreaterThan(75)
  })

  it('is lost with bad results, after a warning and an ultimatum, and other clubs call', () => {
    const { status, news } = weeks(40, 18)
    expect(status.dismissal?.reason).toBe('results')
    expect(news.slice(0, 3)).toEqual([
      'news.boardWarning.title',
      'news.boardUltimatum.title',
      'news.dismissed_results.title',
    ])
    expect(status.jobOffers?.offers).toHaveLength(3)
    expect(status.reputation).toBe(82)
  })

  it('is lost with the money below zero for months, but not by a coach', () => {
    const { status, news } = weeks(60, 6, -5_000_000)
    expect(status.dismissal?.reason).toBe('money')
    expect(news).toContain('news.lateWages.title')
    const coach = reviewManagerWeek({ ...context(6, -5_000_000), careerMode: 'coach' })
    expect(coach.status.board!.weeksInDebt).toBe(0)
  })

  it('ends the season with more offers for who did better', () => {
    const end = (position: number, isRelegated = false) =>
      reviewManagerSeason(context(position), { position, total: 20, isPromoted: false, isRelegated })
    expect(end(1).status.jobOffers?.offers.length).toBeGreaterThan(0)
    expect(end(1).status.reputation).toBeGreaterThan(end(4).status.reputation!)
    expect(end(9).status.jobOffers).toBeUndefined()
    expect(end(9).status.dismissal).toBeUndefined()
    expect(end(19, true).status.dismissal?.reason).toBe('season')
  })
})

describe('reputation of the clubs', () => {
  it('follows the table compared with what each club promised', () => {
    const clubs = new Map(['big', 'mid', 'low'].map((id, i) => [id, club(id, 80 - i * 10)]))
    const table = ['low', 'mid', 'big'].map((id) => row(id))
    const changes = leagueReputationChanges(table, clubs, [], ['big'])
    expect(changes.get('low')).toBeGreaterThan(1)
    expect(changes.get('mid')).toBe(0)
    expect(changes.get('big')).toBeLessThan(-2)
  })
})
