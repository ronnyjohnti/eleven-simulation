import { describe, expect, it } from 'vitest'
import type { Player, PositionCode } from '@eleven/shared-types'
import { buildTactics, createMatchSession, simulateMatch } from '../src'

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
    clubId,
    history: [],
  })) as unknown as Player[]

const team = (clubId: string) => {
  const players = squad(clubId)
  return { clubId, players, tactics: buildTactics(players) }
}
type Session = ReturnType<typeof createMatchSession>
const playUntil = (session: Session, minute: number) => {
  while (session.minute < minute) session.advanceMinute()
}
/** A seed without automatic changes of the club, which would use up stops. */
const SEED = Array.from({ length: 200 }, (_, index) => index + 1).find(
  (seed) =>
    !simulateMatch(team('a'), team('b'), seed).events.some(
      ({ type, clubId }) => clubId === 'a' && ['substitution', 'red_card'].includes(type),
    ),
)!
const start = () => createMatchSession(team('a'), team('b'), SEED)
const pairs = (session: Session, count: number) => {
  const { lineup, substitutes } = session.tactics.home
  return Array.from({ length: count }, (_, index) => ({
    outgoingPlayerId: lineup[lineup.length - 1 - index]!.playerId!,
    incomingPlayerId: substitutes[index] as string,
  }))
}
const change = (session: Session, count = 1) =>
  session.changeTeam('a', { substitutions: pairs(session, count) })

describe('changes of the manager', () => {
  it('takes several players at once in a single stop', () => {
    const session = start()
    playUntil(session, 60)
    expect(change(session, 3)).toHaveLength(3)
    expect(session.changesLeft('a')).toMatchObject({ substitutions: 2, stops: 2, maxStops: 3 })
    // The ball has not rolled yet: it is still the same stop
    change(session)
    expect(session.changesLeft('a')).toMatchObject({ substitutions: 1, stops: 2, isFree: true })
  })

  it('allows three stops, and half-time does not count', () => {
    const session = start()
    playUntil(session, 20)
    change(session)
    playUntil(session, 45)
    expect(session.changesLeft('a')).toMatchObject({ stops: 2, isFree: true })
    change(session)
    expect(session.changesLeft('a').stops).toBe(2)
    playUntil(session, 60)
    change(session)
    playUntil(session, 70)
    change(session)
    playUntil(session, 80)
    expect(session.changesLeft('a')).toMatchObject({ substitutions: 1, stops: 0, canStop: false })
    expect(() => change(session)).toThrow('stops')
    // Tactics may always change
    session.changeTeam('a', { style: 'offensive' })
    expect(session.tactics.home.style).toBe('offensive')
  })

  it('keeps the stops in a match that is resumed', () => {
    const session = start()
    playUntil(session, 30)
    change(session)
    playUntil(session, 50)
    const resumed = createMatchSession(team('a'), team('b'), SEED, session.snapshot())
    expect(resumed.changesLeft('a')).toEqual(session.changesLeft('a'))
    expect(resumed.changesLeft('a').stops).toBe(2)
  })

  it('accepts all of it or nothing', () => {
    const session = start()
    playUntil(session, 50)
    const before = session.tactics.home
    const [good] = pairs(session, 1)
    expect(() =>
      session.changeTeam('a', {
        style: 'offensive',
        substitutions: [good!, { outgoingPlayerId: 'nobody', incomingPlayerId: 'a-1' }],
      }),
    ).toThrow('not in the lineup')
    expect(() =>
      session.changeTeam('a', { positions: [{ playerId: 'nobody', position: 'ST', slot: 2 }] }),
    ).toThrow('positions')
    expect(session.tactics.home).toEqual(before)
    expect(session.changesLeft('a').substitutions).toBe(5)
  })

  it('puts each one where the manager chose, already with who comes on', () => {
    const session = start()
    playUntil(session, 45)
    const [swap] = pairs(session, 1)
    const positions = session.tactics.home.lineup.map(({ playerId, position }, index) => ({
      playerId: playerId === swap!.outgoingPlayerId ? swap!.incomingPlayerId : playerId!,
      position: index === 1 ? 'CM' : position,
      slot: index === 0 ? 25 : index,
    }))
    session.changeTeam('a', { formation: '5-4-1', substitutions: [swap!], positions })
    const { lineup, formation } = session.tactics.home
    expect(formation).toBe('5-4-1')
    expect(lineup.map(({ playerId, position, slot }) => ({ playerId, position, slot }))).toEqual(
      positions,
    )
    playUntil(session, 90)
    expect(session.finished).toBe(true)
  })

  it('never lets a club stop the match more than three times', () => {
    for (let seed = 1; seed <= 60; seed++) {
      const home = team('a')
      home.tactics = { ...home.tactics, computerStyle: 'balanced' }
      const { events } = simulateMatch(home, team('b'), seed)
      const minutes = events.flatMap(({ type, clubId, minute }) =>
        type === 'substitution' && clubId === 'a' && minute !== 46 ? [minute] : [],
      )
      expect(new Set(minutes).size).toBeLessThanOrEqual(3)
    }
  })
})

describe('who changes the team', () => {
  const ownChanges = (session: Session) =>
    session.events.filter(({ type, clubId }) => type === 'substitution' && clubId === 'a')
  const seeds = Array.from({ length: 60 }, (_, index) => index + 1)

  it('is only the manager while in charge, even with someone hurt', () => {
    let injuries = 0
    for (const seed of seeds) {
      const session = createMatchSession(team('a'), team('b'), seed)
      session.takeCharge('a')
      playUntil(session, 90)
      expect(ownChanges(session)).toEqual([])
      const hurt = session.performances.filter(({ isHome, injured }) => isHome && injured)
      injuries += hurt.length
      expect(hurt.every(({ fitness }) => fitness! <= 35)).toBe(true)
    }
    expect(injuries).toBeGreaterThan(0)
  })

  it('is the assistant from the moment the team is handed over', () => {
    let styles = 0
    for (const seed of seeds) {
      const session = createMatchSession(team('a'), team('b'), seed)
      session.takeCharge('a')
      playUntil(session, 50)
      const { lineup } = session.tactics.home
      session.handOver('a')
      expect(session.tactics.home.lineup).toEqual(lineup)
      playUntil(session, 90)
      const changes = ownChanges(session)
      expect(changes.length).toBeGreaterThan(0)
      expect(changes.length).toBeLessThanOrEqual(5)
      expect(changes.every(({ minute }) => minute > 50)).toBe(true)
      if (session.tactics.home.style !== 'balanced') styles++
    }
    expect(styles).toBeGreaterThan(0)
  })
})

describe('performances during the match', () => {
  it('follow the match, and end as the ones of the result', () => {
    const session = start()
    expect(session.performances.every(({ rating }) => rating === undefined)).toBe(true)
    playUntil(session, 1)
    const starter = session.tactics.home.lineup[10]!.playerId
    const of = () => session.performances.find(({ playerId }) => playerId === starter)!
    expect(of().rating).toBeCloseTo(6, 0)
    const { fitness } = of()
    playUntil(session, 60)
    expect(of().fitness).toBeLessThan(fitness!)
    playUntil(session, 90)
    expect(session.performances).toEqual(session.finalResult!.playerPerformances)
  })
})
