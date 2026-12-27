import { describe, expect, it } from 'vitest'
import type { Club, Competition, CupPhase, Match } from '@eleven/shared-types'
import { progressCup } from '../src/competition/cupProgress'
import {
  addMissingSecondLegs,
  advanceCupRound,
  generateCupDraw,
  getCupStage,
} from '../src/competition/cup'
import {
  createCupEdition,
  cupPhaseSizes,
  findCupFormatProblem,
} from '../src/index'
import { nextCupFormat } from '../src/competition/cupEdition'
import { stateDistance } from '../src/competition/cupPairing'
import { tieWinnerId, withShootout } from '../src/competition/cupTie'

describe('cup knockout engine', () => {
  const drawn = (seed: number) =>
    ({
      seed,
      status: 'simulated',
      homeClubId: 'a',
      awayClubId: 'b',
      events: [],
      tactics: { home: { lineup: [] }, away: { lineup: [] } },
      result: { homeGoals: 1, awayGoals: 1 },
    }) as unknown as Match

  it('decides a drawn match with a deterministic shootout that follows the rules', () => {
    expect(withShootout(drawn(42))).toEqual(withShootout(drawn(42)))
    for (let seed = 0; seed < 300; seed++) {
      const { home, away, kicks = [] } = withShootout(drawn(seed)).result!.penalties!
      expect(home).not.toBe(away)
      const goals = (side: string, until = kicks.length) =>
        kicks.slice(0, until).filter((kick) => kick.side === side && kick.scored).length
      expect([goals('home'), goals('away')]).toEqual([home, away])
      const taken = (side: string) => kicks.filter((kick) => kick.side === side).length
      expect(Math.abs(taken('home') - taken('away'))).toBeLessThanOrEqual(1)
      if (kicks.length > 10) {
        // Sudden death: level after five each, and always in pairs
        expect(goals('home', 10)).toBe(goals('away', 10))
        expect(kicks.length % 2).toBe(0)
      }
    }
  })

  it('adds up both legs, without the away goals rule', () => {
    const firstLeg = { ...drawn(1), leg: 1, homeClubId: 'b', awayClubId: 'a' } as Match
    const second = (homeGoals: number, awayGoals: number) =>
      ({ ...drawn(2), leg: 2, result: { homeGoals, awayGoals } }) as Match
    expect(withShootout(firstLeg).result?.penalties).toBeUndefined()
    expect(tieWinnerId(firstLeg)).toBeNull()
    expect(tieWinnerId(second(0, 1), firstLeg)).toBe('b')
    // 1-1 away and 0-0 at home goes to penalties, even when another first leg scored more
    expect(withShootout(second(0, 0), firstLeg).result?.penalties).toBeDefined()
    const lost = { ...firstLeg, result: { homeGoals: 2, awayGoals: 0 } }
    expect(withShootout(second(2, 0), lost).result?.penalties).toBeDefined()
    expect(withShootout(second(3, 0), lost).result?.penalties).toBeUndefined()
  })

  it('generates preliminary round for non-power-of-2 club counts and advances to champion', () => {
    const clubs = Array.from({ length: 40 }, (_, i) => `club_${i + 1}`)
    const startDate = new Date('2025-02-05T19:00:00.000Z')
    const draw1 = generateCupDraw(clubs, startDate, 1234, 1, 'br-copa')

    // 40 clubs -> 32 prevPowerOf2, 8 excess -> 16 teams play 8 matches in Round 1, 24 get byes
    expect(draw1.matches).toHaveLength(8)

    const comp: Competition = {
      id: 'br-copa',
      name: 'Copa do Brasil',
      type: 'cup',
      gender: 'male',
      country: 'BRA',
      seasonId: '2025',
      clubIds: clubs,
      rounds: [draw1.round],
      rules: {
        teamCount: clubs.length,
        foreignPlayerLimit: 7,
        transferWindows: [],
        promotionSpots: 0,
        relegationSpots: 0,
        pointsForWin: 3,
      },
    }

    let allMatches = draw1.matches.map((m) => ({
      ...m,
      status: 'simulated' as const,
      result: { homeGoals: 1, awayGoals: 1 },
    }))

    // Round 2 should be Round of 32 (16 ties, home and away)
    const adv2 = advanceCupRound(comp, allMatches, new Date('2025-03-05T19:00:00.000Z'), 1234)
    expect(adv2.ready).toBe(true)
    expect(adv2.finished).toBe(false)
    expect(adv2.newMatches).toHaveLength(32)

    // Simulate through Round of 32, 16, QF, SF, Final
    let currentComp = { ...comp, rounds: [...comp.rounds, adv2.round!] }
    allMatches = [
      ...allMatches,
      ...adv2.newMatches!.map((m) => ({
        ...m,
        status: 'simulated' as const,
        result: { homeGoals: 2, awayGoals: 1 }, // Level on aggregate
      })),
    ]

    for (const expectedMatches of [16, 8, 4, 1]) {
      const adv = advanceCupRound(currentComp, allMatches, new Date('2025-04-01T19:00:00.000Z'), 1234)
      expect(adv.ready).toBe(true)
      expect(adv.finished).toBe(false)
      expect(adv.newMatches).toHaveLength(expectedMatches)
      currentComp = { ...currentComp, rounds: [...currentComp.rounds, adv.round!] }
      allMatches = [
        ...allMatches,
        ...adv.newMatches!.map((m) => ({
          ...m,
          status: 'simulated' as const,
          result: { homeGoals: 2, awayGoals: 0 },
        })),
      ]
    }

    const finalAdv = advanceCupRound(currentComp, allMatches, new Date('2025-08-01T19:00:00.000Z'), 1234)
    expect(finalAdv.ready).toBe(true)
    expect(finalAdv.finished).toBe(true)
    expect(finalAdv.championId).toBeTruthy()
  })

  it('draws the next round away from the league day', () => {
    const clubIds = ['a', 'b', 'c', 'd']
    const draw = generateCupDraw(clubIds, new Date('2025-01-04T00:00:00.000Z'), 7)
    const played = draw.matches.map((match) => ({
      ...match,
      status: 'simulated' as const,
      result: { homeGoals: 1, awayGoals: 0 },
    }))
    const leagueDay = '2025-01-08T00:00:00.000Z'
    const progress = progressCup({
      saveId: 'save',
      playerClubId: 'a',
      date: leagueDay,
      cup: { id: 'br-copa', name: 'Copa', type: 'cup', clubIds, rounds: [draw.round], rules: {} } as unknown as Competition,
      matches: played,
      clubs: [],
    })
    const nextDate = new Date(progress!.newMatches[0]!.date)
    expect(nextDate.getUTCDay()).not.toBe(new Date(leagueDay).getUTCDay())
  })
})

describe('Copa do Brasil of 2027', () => {
  const STATES = ['SP', 'RJ', 'MG', 'RS', 'BA', 'PE', 'CE', 'PA', 'AM', 'GO', 'PR', 'SC', 'AC', 'RO']
  const clubs = Array.from(
    { length: 128 },
    (_, i) =>
      ({
        id: `c${i}`,
        name: `Club ${i}`,
        state: STATES[i % STATES.length],
        reputation: 95 - Math.floor(i / 2),
      }) as Club,
  )
  const stateOf = new Map(clubs.map((club) => [club.id, club.state]))
  const topLeagueClubIds = clubs.slice(0, 20).map((club) => club.id)
  const PHASES: CupPhase[] = [
    { weeks: [0], regional: true, avoidSameState: true, entries: [{ from: 'ranking', clubs: 40 }] },
    { weeks: [3], regional: true, entries: [{ from: 'ranking', clubs: 60 }] },
    { weeks: [4], regional: true, entries: [{ from: 'winners', clubs: 8, clubIds: ['c127'] }] },
    { weeks: [5], regional: true },
    { weeks: [7, 8], entries: [{ from: 'league', leagueId: 'top' }] },
    { weeks: [18, 21] },
    { weeks: [26, 27] },
    { weeks: [33, 34] },
    { weeks: [38] },
  ]
  const create = (list = clubs, phases = PHASES, isFirstSeason = true) =>
    createCupEdition({
      id: 'br-copa',
      name: 'Copa do Brasil',
      country: 'BRA',
      format: { phases },
      seasonId: '2027',
      startDate: new Date('2027-01-06T00:00:00.000Z'),
      seed: 77,
      clubs: list,
      leagueClubIds: (id) => (id === 'top' ? topLeagueClubIds : []),
      isFirstSeason,
    })!

  it('plays nine phases with the entries, legs and dates of the regulations', () => {
    const created = create()
    let cup = created.competition
    const matches = new Map(created.matches.map((match) => [match.id, match]))
    let date = '2027-01-03T00:00:00.000Z'

    for (let week = 0; week < 45 && !cup.championId; week++) {
      date = new Date(Date.parse(date) + 7 * 86_400_000).toISOString()
      for (const match of matches.values()) {
        if (match.status !== 'scheduled' || match.date >= date) continue
        const result = { homeGoals: match.seed % 3, awayGoals: (match.seed >> 3) % 3 }
        matches.set(match.id, { ...match, status: 'simulated', result })
      }
      const progress = progressCup({
        saveId: 'save',
        playerClubId: 'c0',
        date,
        cup,
        matches: [...matches.values()],
        clubs,
      })
      if (!progress) continue
      cup = progress.cup
      for (const match of [...progress.updatedMatches, ...progress.newMatches]) {
        expect(progress.newMatches.includes(match) && match.date < date).toBe(false)
        matches.set(match.id, match)
      }
    }

    expect(cup.championId).toBeDefined()
    expect(matches.size).toBe(157)
    const phases = cup.rounds.map(({ matchIds }) => matchIds.map((id) => matches.get(id)!))
    const clubsIn = (phase: Match[]) => new Set(phase.flatMap((m) => [m.homeClubId, m.awayClubId]))
    expect(phases.map((phase) => phase.length)).toEqual([20, 40, 24, 12, 32, 16, 8, 4, 1])
    expect(phases.map((phase) => clubsIn(phase).size)).toEqual([40, 80, 48, 24, 32, 16, 8, 4, 2])
    expect(topLeagueClubIds.every((id) => clubsIn(phases[4]!).has(id))).toBe(true)
    expect(phases.slice(0, 4).some((phase) => clubsIn(phase).has('c0'))).toBe(false)
    expect(phases[4]!.every((match) => match.leg !== undefined)).toBe(true)
    expect(phases.slice(0, 6).map((phase) => phase[0]!.date.slice(5, 10))).toEqual([
      '01-06', '01-27', '02-03', '02-10', '02-24', '05-12',
    ])
    expect(phases[4]![1]!.date.slice(5, 10)).toBe('03-03')
    expect(cup.rounds.map(({ number }) => getCupStage(cup, number)).slice(4)).toEqual([
      'round', 'roundOf16', 'quarterFinal', 'semiFinal', 'final',
    ])

    // Regional draw: nobody from the same state in the first phase, and short trips
    const states = phases[0]!.map((m) => [stateOf.get(m.homeClubId), stateOf.get(m.awayClubId)])
    expect(states.every(([home, away]) => home !== away)).toBe(true)
    const trips = states.map(([home, away]) => stateDistance(home, away))
    expect(trips.filter((km) => km <= 800).length).toBeGreaterThan(trips.length / 2)
  })

  it('is a plain knockout when the database lacks clubs', () => {
    const { competition, matches } = create(clubs.slice(0, 40))
    expect(competition.rules.cupPhases).toBeUndefined()
    expect(competition.clubIds).toHaveLength(40)
    expect(matches).toHaveLength(8)
    // The save keeps the format for when there are enough clubs
    expect(nextCupFormat(competition)?.phases).toEqual(PHASES)
  })

  it('gives the places of champions to the named clubs only in the first edition', () => {
    expect(create().competition.entryPhases?.['c127']).toBe(3)
    expect(create(clubs, PHASES, false).competition.entryPhases?.['c127']).toBe(1)
  })

  it('plays any other format that a database defines', () => {
    const phases: CupPhase[] = [
      { weeks: [2, 3], entries: [{ from: 'ranking', clubs: 4 }] },
      { weeks: [10], entries: [{ from: 'ranking', clubs: 2 }] },
      { weeks: [20, 21] },
    ]
    const { competition, matches } = create(clubs.slice(0, 6), phases)
    expect(competition.entryPhases).toEqual({ c0: 2, c1: 2, c2: 1, c3: 1, c4: 1, c5: 1 })
    expect(matches.map(({ date }) => date.slice(5, 10)).sort()).toEqual([
      '01-20', '01-20', '01-27', '01-27',
    ])
    const played = matches.map((match) => ({
      ...match,
      status: 'simulated' as const,
      result: { homeGoals: match.leg === 1 ? 2 : 0, awayGoals: 0 },
    }))
    const next = advanceCupRound(competition, played, new Date('2027-02-01T00:00:00.000Z'), 1)
    expect(next.newMatches).toHaveLength(2)
    expect(next.newMatches![0]!.date.slice(5, 10)).toBe('03-17')
  })

  it('tells what makes a format unplayable', () => {
    const size = () => 20
    const problemOf = (phases: CupPhase[]) => findCupFormatProblem(phases, size)
    const four = { entries: [{ from: 'ranking' as const, clubs: 4 }] }
    expect(cupPhaseSizes(PHASES, size)).toEqual([40, 80, 48, 24, 32, 16, 8, 4, 2])
    expect(problemOf(PHASES)).toBeNull()
    expect(problemOf([])).toEqual({ problem: 'noPhases', phase: 1 })
    expect(problemOf([{ weeks: [0], ...four }])).toEqual({ problem: 'finalClubs', phase: 1 })
    expect(
      problemOf([{ weeks: [0], entries: [{ from: 'ranking', clubs: 6 }] }, { weeks: [1] }]),
    ).toEqual({ problem: 'oddClubs', phase: 2 })
    expect(problemOf([{ weeks: [3], ...four }, { weeks: [3] }])).toEqual({
      problem: 'weeksOrder',
      phase: 2,
    })
  })

  it('gives second legs to a phase of an old cup only while nobody played it', () => {
    const ids = clubs.slice(0, 8).map((club) => club.id)
    const draw = generateCupDraw(ids, new Date('2026-06-10T00:00:00.000Z'), 5, 4)
    const cup = {
      ...create(clubs.slice(0, 40)).competition,
      rounds: [{ number: 3, matchIds: [] }, draw.round],
    }
    const changed = addMissingSecondLegs(cup, draw.matches)!
    expect(changed.matches).toHaveLength(8)
    expect(changed.cup.rounds.at(-1)?.matchIds).toHaveLength(8)
    expect(addMissingSecondLegs(changed.cup, changed.matches)).toBeNull()
    const [first, ...rest] = draw.matches
    expect(addMissingSecondLegs(cup, [{ ...first!, status: 'simulated' }, ...rest])).toBeNull()
  })
})
