import { sumHistory } from '../src/season/playerRecords'
import { describe, it, expect } from 'vitest'
import { calculateMarketValue } from '../src/transfer/valuation'
import { planWeek, type WeekSnapshot } from '../src/calendar/planWeek'
import { applyMatchConsequences } from '../src/match/consequences'
import { generateWeeklyDilemma } from '../src/calendar/events'
import { createLiveMatch, scheduledClubMatchesBefore } from '../src/calendar/userMatch'
import { progressCup } from '../src/competition/cupProgress'
import { advanceDateByDaysUtc } from '../src/utils/date'
import type { Club, Competition, Match, MatchStats, Player, PositionCode, StaffMember, DetailedMatch } from '@eleven/shared-types'
import type { SimulationResult } from '../src/match/simulator'

const EMPTY_STATS: MatchStats = {
  homePossession: 50,
  awayPossession: 50,
  homeShots: 0,
  awayShots: 0,
  homeShotsOnTarget: 0,
  awayShotsOnTarget: 0,
  homeFouls: 0,
  awayFouls: 0,
  homeYellowCards: 0,
  awayYellowCards: 0,
  homeRedCards: 0,
  awayRedCards: 0,
  homexG: 0,
  awayxG: 0,
}

function createMockPlayer(id: string, clubId: string, name: string): Player {
  return {
    id,
    name,
    clubId,
    age: 24,
    gender: 'male',
    nationality: 'BRA',
    dominantFoot: 'right',
    positions: [{ code: 'ST', familiarity: 100 }],
    attributes: {
      finishing: 15,
      passing: 12,
      defending: 5,
      speed: 14,
      physical: 13,
      technique: 14,
      reflexes: 5,
    },
    hidden: { consistency: 12, bigGamePerformance: 11, potential: 16 },
    fitness: 100,
    morale: 80,
    contractUntil: '2026-12-31',
    salary: 50000,
    value: 5000000,
    history: [],
  }
}

function createMockClub(id: string, name: string): Club {
  return {
    id,
    name,
    shortName: name.slice(0, 3).toUpperCase(),
    gender: 'male',
    reputation: 75,
    finances: {
      balance: 1000000,
      weeklyWage: 50000,
      transferBudget: 500000,
      revenues: [],
      expenses: [],
      sponsors: [],
      debts: [],
    },
    stadium: { name: `${name} Stadium`, capacity: 30000 },
    tactics: {
      formation: '4-3-3',
      style: 'balanced',
      instructions: [],
      lineup: [],
      substitutes: [],
      players: [],
    },
    aiProfile: {
      type: 'neutral',
      spendingAggression: 50,
      youthFocus: 50,
      tacticalPreference: 'balanced',
    },
    staffIds: [],
    playerIds: [],
    youthAcademy: { level: 2 },
  }
}

function createMockSquad(clubId: string): Player[] {
  const positions: PositionCode[] = ['GK', 'CB', 'CB', 'LB', 'RB', 'CDM', 'CM', 'CAM', 'RW', 'LW', 'ST', 'CM', 'CB']
  return positions.map((pos, idx) => ({
    ...createMockPlayer(`${clubId}-p${idx + 1}`, clubId, `Player ${idx + 1}`),
    positions: [{ code: pos, familiarity: 100 }],
  }))
}

describe('planWeek (Functional Core)', () => {
  it('advances the calendar date by exactly 7 days in pure UTC', () => {
    const startDate = '2026-05-10T12:00:00.000Z'
    const advanced = advanceDateByDaysUtc(startDate, 7)
    expect(advanced).toBe('2026-05-17T12:00:00.000Z')
  })

  it('charges the staff, uses the doctor and lets go whose contract ended', () => {
    const doctor: StaffMember = {
      id: 'doctor',
      name: 'Ana Lima',
      role: 'doctor',
      attributes: {
        tactical: 1,
        technical: 1,
        motivating: 1,
        physiotherapy: 100,
        judgingPlayerAbility: 1,
        judgingPlayerPotential: 1,
      },
      salary: 7_000,
      contractUntil: '2026-05-12',
    }
    const injured = Array.from({ length: 40 }, (_, index) => ({
      ...createMockPlayer(`p${index}`, index < 20 ? 'c1' : 'c2', 'Injured'),
      injuryMatchesRemaining: 1,
    }))
    const week = (staff: StaffMember[]) =>
      planWeek({
        saveId: 'save',
        playerClubId: 'c1',
        currentDate: '2026-05-10T12:00:00.000Z',
        matches: [],
        competitions: [],
        clubs: [createMockClub('c1', 'Mine'), createMockClub('c2', 'Other')],
        players: injured,
        staff,
        transferOffers: [],
        transferObligations: [],
      })
    const [without, withDoctor] = [week([]), week([doctor])]
    const balances = (patch: typeof without) => patch.updatedClubs.map((c) => c.finances.balance)
    expect(balances(without)[0]! - balances(withDoctor)[0]!).toBe(7_000)
    expect(balances(withDoctor)[1]).toBe(balances(without)[1])
    expect(withDoctor.leavingStaffIds).toEqual(['doctor'])
    const stillInjured = (patch: typeof without, clubId: string) =>
      patch.updatedPlayers.filter((p) => p.clubId === clubId && p.injuryMatchesRemaining).length
    expect(stillInjured(without, 'c1')).toBe(20)
    expect(stillInjured(withDoctor, 'c1')).toBeLessThan(20)
    expect(stillInjured(withDoctor, 'c1')).toBeGreaterThan(0)
    expect(stillInjured(withDoctor, 'c2')).toBe(20)
  })

  it('accumulates player consequences across multiple matches in the same weekly window without overwriting', () => {
    const seasonId = '2026'

    const striker = createMockPlayer('striker-1', 'club-a', 'Pedro')
    striker.fitness = 100
    striker.morale = 75
    striker.history = []

    const dummyMatch1: DetailedMatch = {
      id: 'm1',
      competitionId: 'comp-1',
      round: 1,
      homeClubId: 'club-a',
      awayClubId: 'club-b',
      date: '2026-05-12T15:00:00.000Z',
      status: 'scheduled',
      events: [{ minute: 23, type: 'goal', playerId: striker.id, clubId: 'club-a', description: 'Goal' }],
      tactics: {
        home: { formation: '4-3-3', style: 'balanced', instructions: [], lineup: [], substitutes: [] },
        away: { formation: '4-3-3', style: 'balanced', instructions: [], lineup: [], substitutes: [] },
      },
      stats: EMPTY_STATS,
      seed: 1,
    }

    const simResult1: SimulationResult = {
      result: { homeGoals: 1, awayGoals: 0 },
      events: dummyMatch1.events,
      stats: EMPTY_STATS,
      tactics: dummyMatch1.tactics,
      playerPerformances: [
        {
          playerId: striker.id,
          minutesPlayed: 90,
          goals: 1,
          yellowCards: 0,
          redCards: 0,
          injured: false,
          fitness: 85,
        },
      ],
    }

    // Match 1 consequences applied
    const postMatch1Players = applyMatchConsequences(dummyMatch1, simResult1, [striker], seasonId)
    const strikerAfterM1 = postMatch1Players.find((p) => p.id === striker.id)!

    expect(strikerAfterM1.history).toHaveLength(1)
    expect(strikerAfterM1.history[0]?.appearances).toBe(1)
    expect(strikerAfterM1.history[0]?.goals).toBe(1)
    expect(strikerAfterM1.fitness).toBe(85)
    expect(strikerAfterM1.morale).toBeGreaterThan(75)

    // The history keeps the rating that the match showed
    const [performance] = simResult1.playerPerformances
    const [rated] = applyMatchConsequences(
      dummyMatch1,
      { ...simResult1, playerPerformances: [{ ...performance!, rating: 8.44 }] },
      [striker],
      seasonId,
    )
    expect(rated!.history[0]?.averageRating).toBe(8.4)
    expect(rated!.recentMatches).toEqual([8.4])

    // Match 2 consequences applied to the ALREADY UPDATED player (fold)
    const dummyMatch2: DetailedMatch = {
      id: 'm2',
      competitionId: 'comp-cup',
      round: 1,
      homeClubId: 'club-a',
      awayClubId: 'club-b',
      date: '2026-05-15T20:00:00.000Z',
      status: 'scheduled',
      events: [{ minute: 70, type: 'goal', playerId: striker.id, clubId: 'club-a', description: 'Goal' }],
      tactics: dummyMatch1.tactics,
      stats: EMPTY_STATS,
      seed: 2,
    }

    const simResult2: SimulationResult = {
      result: { homeGoals: 2, awayGoals: 1 },
      events: dummyMatch2.events,
      stats: EMPTY_STATS,
      tactics: dummyMatch2.tactics,
      playerPerformances: [
        {
          playerId: striker.id,
          minutesPlayed: 90,
          goals: 1,
          yellowCards: 0,
          redCards: 0,
          injured: false,
          fitness: 72,
        },
      ],
    }

    const postMatch2Players = applyMatchConsequences(dummyMatch2, simResult2, [strikerAfterM1], seasonId)
    const strikerAfterM2 = postMatch2Players.find((p) => p.id === striker.id)!

    // Verify consequences accumulated: 2 appearances, 2 goals, fitness further reduced, no reset!
    // One line for each competition of the season
    expect(strikerAfterM2.history).toHaveLength(2)
    expect(sumHistory(strikerAfterM2.history)).toMatchObject({ appearances: 2, goals: 2 })
    expect(strikerAfterM2.fitness).toBe(72)
  })

  it('generates weekly dilemmas with independent salted seeds avoiding 2/3 correlation bias', () => {
    const squad = createMockSquad('user-club')
    let pressCount = 0
    let lockerCount = 0
    let totalEvents = 0

    // Sample across 400 consecutive weeks
    const currentDate = new Date('2026-01-01T00:00:00.000Z')
    for (let i = 0; i < 400; i++) {
      currentDate.setUTCDate(currentDate.getUTCDate() + 7)
      const dateIso = currentDate.toISOString()
      const event = generateWeeklyDilemma('save-test', 'user-club', dateIso, squad)
      if (event) {
        totalEvents++
        if (event.category === 'press') pressCount++
        if (event.category === 'locker_room') lockerCount++
      }
    }

    expect(totalEvents).toBeGreaterThan(0)
    // Over 400 samples, both categories must be well-represented (neither 0 nor overwhelmingly skewed 2:1)
    expect(pressCount).toBeGreaterThan(20)
    expect(lockerCount).toBeGreaterThan(20)
    const ratio = pressCount / (pressCount + lockerCount)
    // Independent seeds produce true ~50/50 split (between 0.35 and 0.65)
    expect(ratio).toBeGreaterThan(0.35)
    expect(ratio).toBeLessThan(0.65)
  })

  it('runs planWeek end-to-end and returns a complete, consistent WeekPatch', () => {
    const clubUser = createMockClub('club-user', 'Palmeiras')
    const clubOpponent = createMockClub('club-opp', 'Flamengo')
    const squadUser = createMockSquad('club-user')
    const squadOpponent = createMockSquad('club-opp')

    const comp: Competition = {
      id: 'league-1',
      name: 'Campeonato Nacional',
      type: 'league',
      seasonId: '2026',
      gender: 'male',
      country: 'BRA',
      clubIds: ['club-user', 'club-opp'],
      rounds: [],
      rules: { teamCount: 2, foreignPlayerLimit: null, transferWindows: [], pointsForWin: 3, promotionSpots: 0, relegationSpots: 0 },
      standings: [],
    }

    const match: Match = {
      id: 'match-round-1',
      competitionId: 'league-1',
      round: 1,
      homeClubId: 'club-user',
      awayClubId: 'club-opp',
      date: '2026-01-10T16:00:00.000Z',
      status: 'scheduled',
      events: [],
      tactics: {
        home: { formation: '4-3-3', style: 'balanced', instructions: [], lineup: [], substitutes: [] },
        away: { formation: '4-3-3', style: 'balanced', instructions: [], lineup: [], substitutes: [] },
      },
      stats: EMPTY_STATS,
      seed: 42,
    }

    const snapshot: WeekSnapshot = {
      saveId: 'save-xyz',
      playerClubId: 'club-user',
      currentDate: '2026-01-05T00:00:00.000Z',
      careerMode: 'manager',
      matches: [match],
      competitions: [comp],
      clubs: [clubUser, clubOpponent],
      players: [...squadUser, ...squadOpponent],
      transferOffers: [],
      transferObligations: [],
    }

    const patch = planWeek(snapshot)

    expect(patch.nextDate).toBe('2026-01-12T00:00:00.000Z')
    // Since user match was scheduled, it was prepared as liveMatch
    expect(patch.liveMatch).toBeDefined()
    expect(patch.liveMatch?.status).toBe('live')
    expect(patch.updatedClubs.length).toBe(2)
    expect(patch.updatedPlayers.length).toBe(squadUser.length + squadOpponent.length)
  })

  describe('two club matches in the same week', () => {
    const cup: Competition = {
      id: 'cup-1',
      name: 'Copa',
      type: 'cup',
      seasonId: '2026',
      gender: 'male',
      country: 'BRA',
      clubIds: ['club-user', 'club-opp', 'club-c', 'club-d'],
      rounds: [{ number: 1, matchIds: ['cup-user', 'cup-other'] }],
      rules: { teamCount: 4, foreignPlayerLimit: null, transferWindows: [], pointsForWin: 3, promotionSpots: 0, relegationSpots: 0 },
      standings: [],
    }
    const league: Competition = { ...cup, id: 'league-1', name: 'Liga', type: 'league', rounds: [] }
    const makeMatch = (id: string, competitionId: string, home: string, away: string, date: string): Match => ({
      id,
      competitionId,
      round: 1,
      homeClubId: home,
      awayClubId: away,
      date,
      status: 'scheduled',
      events: [],
      tactics: {
        home: { formation: '4-3-3', style: 'balanced', instructions: [], lineup: [], substitutes: [] },
        away: { formation: '4-3-3', style: 'balanced', instructions: [], lineup: [], substitutes: [] },
      },
      stats: EMPTY_STATS,
      seed: 42,
    })
    const clubs = cup.clubIds.map((id) => createMockClub(id, `Nome ${id}`))
    const snapshot: WeekSnapshot = {
      saveId: 'save-double',
      playerClubId: 'club-user',
      currentDate: '2026-01-05T00:00:00.000Z',
      matches: [
        makeMatch('cup-user', 'cup-1', 'club-opp', 'club-user', '2026-01-10T16:00:00.000Z'),
        makeMatch('cup-other', 'cup-1', 'club-c', 'club-d', '2026-01-10T16:00:00.000Z'),
        makeMatch('league-user', 'league-1', 'club-user', 'club-c', '2026-01-07T16:00:00.000Z'),
      ],
      competitions: [cup, league],
      clubs,
      players: cup.clubIds.flatMap((id) => createMockSquad(id)),
      transferOffers: [],
      transferObligations: [],
    }

    it('opens the first one and keeps the other scheduled for the manager', () => {
      const patch = planWeek(snapshot)
      expect(patch.userMatchId).toBe('league-user')
      expect(patch.completedMatches.map((match) => match.id)).toEqual(['cup-other'])
      expect(patch.newMatches).toEqual([])

      const played = new Set([...patch.completedMatches, patch.liveMatch!].map((m) => m.id))
      const pending = scheduledClubMatchesBefore(
        snapshot.matches.filter((match) => !played.has(match.id)),
        'club-user',
        patch.nextDate,
      )
      expect(pending.map((match) => match.id)).toEqual(['cup-user'])

      const live = createLiveMatch(pending[0]!, patch.updatedPlayers, 'club-user')
      expect(live.status).toBe('live')
      expect(live.tactics!.home.lineup).toHaveLength(11)
      expect(live.tactics!.away.lineup).toHaveLength(11)
    })

    it('draws the next cup round, with penalties and a message, after the last result', () => {
      const [cupUser, cupOther] = snapshot.matches as [Match, Match]
      const input = {
        saveId: snapshot.saveId,
        playerClubId: 'club-user',
        date: '2026-01-12T00:00:00.000Z',
        cup,
        clubs,
      }
      const other: Match = { ...cupOther, status: 'simulated', result: { homeGoals: 2, awayGoals: 0 } }
      expect(progressCup({ ...input, matches: [cupUser, other] })).toBeNull()

      const drawn: Match = { ...cupUser, status: 'simulated', result: { homeGoals: 1, awayGoals: 1 } }
      const progress = progressCup({ ...input, matches: [drawn, other] })
      expect(progress?.updatedMatches[0]?.result?.penalties).toBeDefined()
      expect(progress?.newMatches).toHaveLength(1)
      expect(progress?.cup.rounds).toHaveLength(2)
      expect(progress?.message?.id).toBe('inbox_cup_draw_cup-1_r2')
    })
  })

  it('hands an accepted counter-offer back to the manager with a message', () => {
    const buyer = createMockClub('club-opp', 'Flamengo')
    buyer.finances = { ...buyer.finances, balance: 50_000_000, transferBudget: 50_000_000 }
    const squad = createMockSquad('club-user')
    const player = squad[0]!
    const value = calculateMarketValue(player)
    const answer = (fee: number) =>
      planWeek({
        saveId: 'save-counter',
        playerClubId: 'club-user',
        currentDate: '2026-01-05T00:00:00.000Z',
        matches: [],
        competitions: [],
        clubs: [createMockClub('club-user', 'Palmeiras'), buyer],
        players: squad,
        transferOffers: [
          {
            id: 'offer-1',
            playerId: player.id,
            fromClubId: 'club-opp',
            toClubId: 'club-user',
            type: 'permanent',
            fee,
            salary: 1000,
            contractYears: 3,
            status: 'countered',
            date: '2026-01-05T00:00:00.000Z',
            responseScheduledDate: '2026-01-07T00:00:00.000Z',
          },
        ],
        transferObligations: [],
      })

    const accepted = answer(value)
    const offer = accepted.transferOffersToPut.find((item) => item.id === 'offer-1')
    expect(offer?.status).toBe('pending')
    expect(Date.parse(offer!.responseDeadline!)).toBeGreaterThan(Date.parse(accepted.nextDate))
    expect(accepted.inboxMessages.some((m) => m.id === 'inbox_offer_offer-1')).toBe(true)

    const refused = answer(value * 3)
    expect(refused.transferOffersToPut.find((item) => item.id === 'offer-1')?.status).toBe('rejected')
    expect(refused.inboxMessages.some((m) => m.id === 'inbox_counter_res_offer-1')).toBe(true)
  })
})
