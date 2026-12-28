import { describe, expect, it } from 'vitest'
import type { Match, MatchEvent, Player, PositionCode } from '@eleven/shared-types'
import { applyMatchConsequences, buildTactics, createMatchSession, simulateMatch } from '../src'

const POSITIONS: PositionCode[] = [
  'GK', 'GK', 'LB', 'LB', 'CB', 'CB', 'CB', 'RB', 'CDM', 'CM', 'CM', 'CM', 'LW', 'LW', 'RW', 'RW',
  'ST', 'ST',
]

const squad = (clubId: string): Player[] =>
  POSITIONS.map((code, index) => ({
    id: `${clubId}-${index}`,
    name: `${clubId} ${index}`,
    age: 25,
    positions: [{ code, familiarity: 100 }],
    attributes: {
      finishing: 70, passing: 70, defending: 70, speed: 70, physical: 70, technique: 70, reflexes: 70,
    },
    hidden: { consistency: 60, bigGamePerformance: 60, potential: 80 },
    morale: 80,
    fitness: 95,
    contractUntil: '2030-12-31',
    clubId,
    history: [],
  })) as unknown as Player[]

const team = (clubId: string, isComputer: boolean) => {
  const players = squad(clubId)
  const tactics = buildTactics(players)
  return {
    clubId,
    players,
    tactics: isComputer ? { ...tactics, computerStyle: 'balanced' as const } : tactics,
  }
}
const changesOf = (events: MatchEvent[], clubId: string) =>
  events.filter((event) => event.type === 'substitution' && event.clubId === clubId)

describe('changes of the clubs of the computer', () => {
  it('changes some players in every match, and leaves the ones of the manager to him', () => {
    for (let seed = 1; seed <= 60; seed++) {
      const { events } = simulateMatch(team('cpu', true), team('user', false), seed)
      const injured = new Set(events.flatMap((e) => (e.type === 'injury' ? [e.playerId] : [])))
      const changes = changesOf(events, 'cpu')
      expect(changes.length).toBeGreaterThanOrEqual(2)
      expect(changes.length).toBeLessThanOrEqual(5)
      expect(
        changesOf(events, 'user').every(({ relatedPlayerId }) => injured.has(relatedPlayerId)),
      ).toBe(true)

      const planned = changes.filter(({ relatedPlayerId }) => !injured.has(relatedPlayerId))
      const cameOn = new Set(changes.map(({ playerId }) => playerId))
      expect(cameOn.size).toBe(changes.length)
      for (const { minute, relatedPlayerId } of planned) {
        expect(minute).toBeGreaterThanOrEqual(46)
        expect(cameOn.has(relatedPlayerId)).toBe(false)
        expect(['cpu-0', 'cpu-1']).not.toContain(relatedPlayerId) // The goalkeepers
      }
    }
  })

  it('makes the same changes when the match is resumed', () => {
    const play = (stopAt?: number) => {
      const home = team('cpu', true)
      const away = team('user', false)
      const tactics = { home: home.tactics, away: away.tactics }
      const match = { id: 'm', homeClubId: 'cpu', awayClubId: 'user', tactics } as unknown as Match
      let session = createMatchSession(home, away, 7)
      while (!session.finished) {
        session.advanceMinute()
        if (session.minute === stopAt) {
          session = createMatchSession(match, 7, session.snapshot())
        }
      }
      return changesOf(session.events, 'cpu')
    }
    expect(play(60)).toEqual(play())
  })

  it('does not make a team clearly stronger than one of the same level without changes', () => {
    let balance = 0
    const matches = 600
    for (let seed = 1; seed <= matches; seed++) {
      const isHome = seed % 2 === 0
      const { result } = simulateMatch(team('a', isHome), team('b', !isHome), seed)
      balance += Math.sign(result.homeGoals - result.awayGoals) * (isHome ? 1 : -1)
    }
    expect(Math.abs(balance / matches)).toBeLessThan(0.15)
  }, 60_000)

  it('counts who came on as a substitute in the history', () => {
    const home = team('cpu', true)
    const away = team('user', false)
    const result = simulateMatch(home, away, 3)
    const match = { id: 'm', competitionId: 'league', homeClubId: 'cpu', awayClubId: 'user', round: 1 }
    const after = applyMatchConsequences(
      match as unknown as Match,
      result,
      [...home.players, ...away.players],
      '2026',
    )
    const cameOn = new Set(changesOf(result.events, 'cpu').map(({ playerId }) => playerId))
    for (const { id, clubId, history } of after) {
      if (clubId !== 'cpu' || history.length === 0) continue
      expect(history[0]).toMatchObject({
        appearances: 1,
        substituteAppearances: cameOn.has(id) ? 1 : 0,
      })
    }
    expect(after.filter(({ history }) => history[0]?.substituteAppearances)).toHaveLength(cameOn.size)
  })
})
