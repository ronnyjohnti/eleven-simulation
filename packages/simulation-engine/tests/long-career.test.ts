import { beforeAll, describe, expect, it } from 'vitest'
import type { Club, Competition, LocalizedEntity, Match, Player, PositionCode } from '@eleven/shared-types'
import {
  SeededRandom,
  applyMatchConsequences,
  baseCompetitionId,
  calculateStandings,
  createLiveMatch,
  createNextSeasonCompetition,
  createTeamMatchInput,
  buildTactics,
  currentSeasonCompetitions,
  generateCupDraw,
  isSeasonComplete,
  planSeasonRollover,
  planWeek,
  scheduledClubMatchesBefore,
  simulateMatch,
} from '../src'

const SEASONS = 3
const FIRST_YEAR = 2026
const USER_CLUB = 'bra-a-1'
const SQUAD: PositionCode[] = [
  'GK', 'GK', 'CB', 'CB', 'CB', 'CB', 'LB', 'LB', 'RB', 'RB', 'CDM',
  'CDM', 'CM', 'CM', 'CM', 'CAM', 'LW', 'LW', 'RW', 'RW', 'ST', 'ST',
]

function makeClub(id: string, countryCode: string, competitionId: string, index: number): Club {
  const reputation = 80 - index * 3
  return {
    id,
    name: `Club ${id}`,
    shortName: id,
    countryCode,
    competitionId,
    gender: 'male',
    reputation,
    finances: {
      balance: reputation * 100_000,
      weeklyWage: 0,
      transferBudget: reputation * 10_000,
      revenues: [],
      expenses: [],
      sponsors: [],
      debts: [],
    },
    stadium: { name: `${id} Arena`, capacity: 20_000 + reputation * 500 },
    tactics: {
      formation: '4-3-3',
      style: 'balanced',
      instructions: [],
      lineup: [],
      substitutes: [],
    },
    aiProfile: {
      type: 'neutral',
      spendingAggression: 50,
      youthFocus: 50,
      tacticalPreference: 'balanced',
    },
    staffIds: [],
    playerIds: [],
    youthAcademy: { level: 5 },
  }
}

function makeSquad(club: Club, rng: SeededRandom): Player[] {
  return SQUAD.map((code, index) => {
    const stat = () => rng.nextInt(40, club.reputation)
    return {
      id: `${club.id}-p${index}`,
      name: `Player ${club.id} ${index}`,
      age: rng.nextInt(18, 32),
      gender: 'male',
      nationality: club.countryCode ?? 'BRA',
      dominantFoot: 'right',
      clubId: club.id,
      positions: [{ code, familiarity: 100 }],
      attributes: {
        finishing: stat(),
        passing: stat(),
        defending: stat(),
        speed: stat(),
        physical: stat(),
        technique: stat(),
        reflexes: stat(),
      },
      hidden: { consistency: 60, bigGamePerformance: 60, potential: 80 },
      morale: 80,
      fitness: 92,
      contractUntil: '2030-12-31T00:00:00.000Z',
      salary: rng.nextInt(10_000, 400_000),
      value: rng.nextInt(500_000, 15_000_000),
      history: [],
    }
  })
}

function makeLeague(
  id: string,
  country: string,
  tier: number,
  clubIds: string[],
  spots: { promotion: number; relegation: number },
): Competition {
  return {
    id,
    name: id,
    type: 'league',
    gender: 'male',
    country,
    tier,
    seasonId: String(FIRST_YEAR),
    clubIds,
    rounds: [],
    rules: {
      teamCount: clubIds.length,
      foreignPlayerLimit: 7,
      transferWindows: [],
      promotionSpots: spots.promotion,
      relegationSpots: spots.relegation,
      pointsForWin: 3,
    },
  }
}

interface SeasonReport {
  year: number
  competitions: Competition[]
  matches: Match[]
  minStarterFitness: number
  clubsInDebt: string[]
  champion: string
  nextMatchIds: string[]
  smallestSquad: number
  youngPlayers: number
}

class World {
  clubs = new Map<string, Club>()
  players = new Map<string, Player>()
  competitions = new Map<string, Competition>()
  matches = new Map<string, Match>()

  put<T extends { id: string }>(table: Map<string, T>, rows: T[]): void {
    for (const row of rows) table.set(row.id, row)
  }

  /** Same primary-key order IndexedDB returns, which puts the Argentine league first. */
  list<T extends { id: string }>(table: Map<string, T>): T[] {
    return [...table.values()].sort((a, b) => (a.id < b.id ? -1 : 1))
  }
}

function createWorld(): World {
  const world = new World()
  const rng = new SeededRandom(7)
  const startDate = new Date(Date.UTC(FIRST_YEAR, 0, 5))
  const leagues = [
    { id: 'arg-primera', country: 'ARG', tier: 1, prefix: 'arg', size: 4, promotion: 0, relegation: 2 },
    { id: 'br-serie-a', country: 'BRA', tier: 1, prefix: 'bra-a', size: 8, promotion: 0, relegation: 2 },
    { id: 'br-serie-b', country: 'BRA', tier: 2, prefix: 'bra-b', size: 8, promotion: 2, relegation: 2 },
  ]

  for (const league of leagues) {
    const clubs = Array.from({ length: league.size }, (_, i) =>
      makeClub(`${league.prefix}-${i + 1}`, league.country, league.id, i),
    )
    world.put(world.clubs, clubs)
    for (const club of clubs) world.put(world.players, makeSquad(club, rng))
    const base = makeLeague(league.id, league.country, league.tier, clubs.map((c) => c.id), league)
    const season = createNextSeasonCompetition(base, FIRST_YEAR, startDate)
    world.put(world.matches, season.matches)
    world.put(world.competitions, [season.competition])
  }

  const cupClubIds = world.list(world.clubs).filter((c) => c.countryCode === 'BRA').map((c) => c.id)
  // 12 participants force a preliminary round with byes, like the real cup.
  const entrants = cupClubIds.slice(0, 12)
  const draw = generateCupDraw(entrants, new Date(Date.UTC(FIRST_YEAR, 0, 8)), 1, 1, 'br-copa')
  world.put(world.matches, draw.matches)
  world.put(world.competitions, [
    {
      ...makeLeague('br-copa', 'BRA', 1, entrants, { promotion: 0, relegation: 0 }),
      type: 'cup',
      rounds: [draw.round],
    },
  ])
  return world
}

function playCareer(): SeasonReport[] {
  const world = createWorld()
  const reports: SeasonReport[] = []
  let currentDate = new Date(Date.UTC(FIRST_YEAR, 0, 5)).toISOString()

  for (let year = FIRST_YEAR; year < FIRST_YEAR + SEASONS; year++) {
    let minStarterFitness = 100
    let weeks = 0

    // A final commanded by the manager only gives a champion in the week after it
    const isOver = () =>
      world.list(world.matches).every((m) => m.status !== 'scheduled') &&
      currentSeasonCompetitions(world.list(world.competitions)).every(
        ({ type, championId }) => type !== 'cup' || championId,
      )
    while (!isOver()) {
      if (++weeks > 60) throw new Error(`Season ${year} never finishes`)
      const patch = planWeek({
        saveId: 'long-career',
        playerClubId: USER_CLUB,
        currentDate,
        matches: world.list(world.matches),
        competitions: world.list(world.competitions),
        clubs: world.list(world.clubs),
        players: world.list(world.players),
        transferOffers: [],
        transferObligations: [],
      })
      world.put(world.matches, [...patch.completedMatches, ...patch.newMatches])
      world.put(world.players, patch.updatedPlayers)
      world.put(world.clubs, patch.updatedClubs)
      world.put(world.competitions, patch.updatedCompetitions)
      currentDate = patch.nextDate

      let next = patch.liveMatch
      while (next) {
        const live: Match = next
        const { home, away } = live.tactics!
        const result = simulateMatch(
          { clubId: live.homeClubId, tactics: home, players: home.players ?? [] },
          { clubId: live.awayClubId, tactics: away, players: away.players ?? [] },
          live.seed,
        )
        const involved = world
          .list(world.players)
          .filter((p) => p.clubId === live.homeClubId || p.clubId === live.awayClubId)
        world.put(
          world.players,
          applyMatchConsequences(
            live,
            result,
            involved,
            String(year),
            world.competitions.get(live.competitionId),
          ),
        )
        world.put(world.matches, [{ ...live, status: 'simulated', ...result }])
        const pending = scheduledClubMatchesBefore(
          world.list(world.matches),
          USER_CLUB,
          currentDate,
        )[0]
        next = pending && createLiveMatch(pending, world.list(world.players), USER_CLUB)
      }

      for (const clubId of world.clubs.keys()) {
        const lineup = buildTactics(
          world.list(world.players).filter((p) => p.clubId === clubId),
        ).lineup
        const average =
          lineup.reduce((sum, entry) => sum + (entry.player?.fitness ?? 0), 0) / lineup.length
        minStarterFitness = Math.min(minStarterFitness, average)
      }
    }

    const current = currentSeasonCompetitions(world.list(world.competitions))
    currentDate = new Date(Date.UTC(year + 1, 0, 5)).toISOString()
    const patch = planSeasonRollover({
      saveId: 'long-career',
      playerClubId: USER_CLUB,
      currentDate,
      competitions: world.list(world.competitions),
      clubs: world.list(world.clubs),
      players: world.list(world.players),
      matches: world.list(world.matches),
      youthPlayers: [],
    })!
    const currentIds = new Set(current.map((c) => c.id))
    reports.push({
      year,
      competitions: current,
      matches: world.list(world.matches).filter((m) => currentIds.has(m.competitionId)),
      minStarterFitness,
      clubsInDebt: world
        .list(world.clubs)
        .filter((c) => c.finances.balance < 0)
        .map((c) => c.id),
      champion: (patch.seasonInbox[0]?.text?.title.params?.club as LocalizedEntity | undefined)?.name ?? '',
      nextMatchIds: patch.nextMatches.map((m) => m.id),
      smallestSquad: Math.min(
        ...patch.updatedClubs.map(
          (club) => patch.rolledPlayers.filter((p) => p.clubId === club.id).length,
        ),
      ),
      youngPlayers: patch.rolledPlayers.filter((p) => p.clubId && p.age <= 17).length,
    })
    world.put(world.players, patch.rolledPlayers)
    world.put(world.clubs, patch.updatedClubs)
    world.put(world.competitions, patch.nextCompetitions)
    world.put(world.matches, patch.nextMatches)
  }
  return reports
}

describe('long career', () => {
  let seasons: SeasonReport[]
  beforeAll(() => {
    seasons = playCareer()
  }, 60_000)

  it('keeps starters fit enough to compete all season', () => {
    // The tightest week has two legs of a cup tie around the league
    for (const season of seasons) expect(season.minStarterFitness).toBeGreaterThan(65)
  })

  it('renews the squads of the computer every season', () => {
    for (const season of seasons) {
      expect(season.smallestSquad).toBeGreaterThanOrEqual(18)
      expect(season.youngPlayers).toBeGreaterThanOrEqual(19 * 2)
    }
  })

  it('does not bankrupt clubs that just run their initial squad', () => {
    // The manager of this career never signs a sponsor, so only that club may run out of money
    for (const season of seasons) {
      expect(season.clubsInDebt.filter((id) => id !== USER_CLUB)).toEqual([])
    }
  })

  it('keeps one edition of each league per season, with stable size and country', () => {
    for (const season of seasons) {
      expect(season.competitions.map((c) => baseCompetitionId(c.id)).sort()).toEqual([
        'arg-primera',
        'br-copa',
        'br-serie-a',
        'br-serie-b',
      ])
      expect(new Set(season.nextMatchIds).size).toBe(season.nextMatchIds.length)
      for (const league of season.competitions.filter((c) => c.type === 'league')) {
        const size = league.country === 'ARG' ? 4 : 8
        const prefix = league.country === 'ARG' ? 'arg-' : 'bra-'
        expect(new Set(league.clubIds).size).toBe(size)
        expect(league.clubIds.every((id) => id.startsWith(prefix))).toBe(true)
        expect(season.matches.filter((m) => m.competitionId === league.id)).toHaveLength(
          size * (size - 1),
        )
      }
    }
  })

  it('swaps the bottom of the first tier with the top of the second', () => {
    const find = (season: SeasonReport, baseId: string) =>
      season.competitions.find((c) => baseCompetitionId(c.id) === baseId)!
    const table = (season: SeasonReport, league: Competition) =>
      calculateStandings(
        season.matches.filter((m) => m.competitionId === league.id),
        league.clubIds,
        3,
      ).map((row) => row.clubId)

    for (let i = 0; i + 1 < seasons.length; i++) {
      const first = table(seasons[i]!, find(seasons[i]!, 'br-serie-a'))
      const second = table(seasons[i]!, find(seasons[i]!, 'br-serie-b'))
      const nextFirst = find(seasons[i + 1]!, 'br-serie-a').clubIds
      expect([...nextFirst].sort()).toEqual([...first.slice(0, 6), ...second.slice(0, 2)].sort())
      expect(seasons[i]!.champion).toContain(`Club ${first[0]}`)
    }
  })

  it('plays a full cup every season, including clubs that start with a bye', () => {
    for (const season of seasons) {
      const cup = season.competitions.find((c) => c.type === 'cup')!
      const matches = season.matches.filter((m) => m.competitionId === cup.id)
      const participants = new Set(matches.flatMap((m) => [m.homeClubId, m.awayClubId]))
      expect(isSeasonComplete(matches)).toBe(true)
      expect([...participants].sort()).toEqual([...cup.clubIds].sort())
      expect(matches.filter((m) => m.leg !== 1)).toHaveLength(cup.clubIds.length - 1)
      expect(cup.championId).toBeDefined()
    }
  })
})

describe('saved lineup revalidation', () => {
  const club = makeClub('bra-a-1', 'BRA', 'br-serie-a', 0)
  const squad = makeSquad(club, new SeededRandom(3))
  const saved = buildTactics(squad)

  const suspended = { yellowCards: 3, suspensionMatchesRemaining: 1 }
  it.each<[string, Partial<Player>]>([
    ['a suspension', { discipline: { 'br-serie-a': suspended } }],
    ['an injury', { injuryMatchesRemaining: 1 }],
  ])(
    'replaces starters and substitutes with %s',
    (_, unavailable) => {
      const keeperId = saved.lineup[0]!.playerId!
      const benched = saved.substitutes[0] as Player
      const roster = squad.map((player) =>
        player.id === keeperId || player.id === benched.id ? { ...player, ...unavailable } : player,
      )
      const { tactics } = createTeamMatchInput(club.id, roster, 'br-serie-a', saved)
      const ids = tactics.lineup.map((entry) => entry.playerId)

      expect(new Set(ids).size).toBe(11)
      expect(ids).not.toContain(keeperId)
      expect(tactics.lineup[0]!.player!.positions[0]!.code).toBe('GK')
      expect(ids.slice(1)).toEqual(saved.lineup.slice(1).map((entry) => entry.playerId))
      expect(tactics.substitutes.map((s) => (s as Player).id)).not.toContain(benched.id)
      expect(tactics.substitutes.some((s) => ids.includes((s as Player).id))).toBe(false)
    },
  )

  it('fields a player who is suspended in another competition only', () => {
    const roster = squad.map((player) => ({ ...player, discipline: { 'br-copa': suspended } }))
    const { tactics } = createTeamMatchInput(club.id, roster, 'br-serie-a', saved)
    expect(tactics.lineup.map((e) => e.playerId)).toEqual(saved.lineup.map((e) => e.playerId))
    expect(() => createTeamMatchInput(club.id, roster, 'br-copa', saved)).toThrow('fewer than 11')
  })

  it('keeps a fully available lineup unchanged', () => {
    const { tactics } = createTeamMatchInput(club.id, squad, 'br-serie-a', saved)
    expect(tactics.lineup).toEqual(saved.lineup)
    expect(tactics.substitutes).toEqual(saved.substitutes)
  })
})
