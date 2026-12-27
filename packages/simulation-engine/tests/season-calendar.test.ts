import { describe, expect, it } from 'vitest'
import type { Club, Competition, CompetitionSeason, Match, Player } from '@eleven/shared-types'
import {
  competitionsToRenew,
  createCupEdition,
  createNextSeasonCompetition,
  editionYear,
  firstMatchDate,
  planSeasonRollover,
  playPast,
  seasonLabel,
} from '../src'

const EUROPE: CompetitionSeason = { start: '07-01', firstMatch: '08-15', lastMatch: '05-24' }
const BRAZIL: CompetitionSeason = { start: '01-01', firstMatch: '01-28', lastMatch: '12-02' }

const club = (id: string, competitionId: string) =>
  ({
    id,
    name: id,
    shortName: id,
    competitionId,
    reputation: 60,
    playerIds: [],
    finances: { balance: 0, revenues: [], expenses: [], sponsors: [], debts: [] },
    stadium: { name: '', capacity: 1000 },
    youthAcademy: { level: 1 },
  }) as unknown as Club

const player = (id: string, clubId: string) =>
  ({
    id,
    name: id,
    age: 22,
    clubId,
    nationality: 'BR',
    positions: [{ code: id.endsWith('0') ? 'GK' : 'CM', familiarity: 100 }],
    attributes: { finishing: 60, passing: 60, defending: 60, speed: 60, physical: 60, technique: 60, reflexes: 60 },
    hidden: { consistency: 60, bigGamePerformance: 60, potential: 70 },
    morale: 70,
    fitness: 80,
    contractUntil: '2030-12-31',
    salary: 1,
    value: 1,
    history: [],
  }) as unknown as Player

const league = (id: string, country: string, seasonRule: CompetitionSeason, year: number, date: string) => {
  const clubIds = ['a', 'b', 'c', 'd'].map((letter) => `${id}-${letter}`)
  const base = {
    id,
    name: id,
    type: 'league',
    gender: 'male',
    country,
    tier: 1,
    seasonId: '',
    clubIds,
    rounds: [],
    rules: {
      teamCount: 4,
      foreignPlayerLimit: null,
      transferWindows: [],
      promotionSpots: 0,
      relegationSpots: 0,
      pointsForWin: 3,
      season: seasonRule,
    },
  } as Competition
  return createNextSeasonCompetition(base, year, firstMatchDate(seasonRule, year, date))
}

describe('season of each competition', () => {
  it('knows which edition is in progress on a date', () => {
    expect(editionYear(EUROPE, '2026-01-04')).toBe(2025)
    expect(editionYear(EUROPE, '2026-07-01')).toBe(2026)
    expect(editionYear(BRAZIL, '2026-01-04')).toBe(2026)
    const world = { start: '06-10', everyYears: 4, editionYear: 2029 }
    expect(editionYear(world, '2026-01-04')).toBe(2025)
    expect(editionYear(world, '2029-06-09')).toBe(2025)
    expect(editionYear(world, '2029-06-10')).toBe(2029)
  })

  it('spreads the rounds between the first and the last day, on the weekday of the career', () => {
    const { competition, matches } = league('eng', 'ENG', EUROPE, 2025, '2026-01-04T00:00:00.000Z')
    const dates = matches.map(({ date }) => date.slice(0, 10)).sort()
    expect(dates[0]).toBe('2025-08-17')
    expect(dates.at(-1)).toBe('2026-05-24')
    expect(new Set(dates.map((date) => new Date(date).getUTCDay()))).toEqual(new Set([0]))
    expect(seasonLabel(competition)).toBe('2025/26')
  })

  it('renews only the competitions whose season has come', () => {
    const date = '2026-01-04T00:00:00.000Z'
    const england = league('eng', 'ENG', EUROPE, 2025, date)
    const brazil = league('bra', 'BRA', BRAZIL, 2026, date)
    const world = {
      competitions: [england.competition, brazil.competition],
      matches: [...england.matches, ...brazil.matches],
      clubs: [...england.competition.clubIds.map((id) => club(id, 'eng')), ...brazil.competition.clubIds.map((id) => club(id, 'bra'))],
      players: [] as Player[],
    }
    world.players = world.clubs.flatMap(({ id }) =>
      Array.from({ length: 20 }, (_, index) => player(`${id}-${index}`, id)),
    )
    const past = playPast(world, { saveId: 's', playerClubId: 'bra-a', date })
    const played = past.matches.filter(({ status }) => status === 'simulated')
    expect(played.length).toBeGreaterThan(0)
    expect(played.every((match) => match.date < date && match.competitionId === england.competition.id)).toBe(true)
    expect(past.competitions[0]!.standings!.some((row) => row.played > 0)).toBe(true)
    expect(past.players.every(({ fitness }) => fitness === 80)).toBe(true)

    const summer = '2026-07-05T00:00:00.000Z'
    const state = {
      saveId: 's',
      playerClubId: 'bra-a',
      currentDate: summer,
      youthPlayers: [],
      ...past,
    }
    // The English league still has matches to play, so it waits
    expect(planSeasonRollover(state)).toBeNull()

    const ended = playPast(past, { saveId: 's', playerClubId: 'bra-a', date: summer })
    const patch = planSeasonRollover({ ...state, ...ended })!
    expect(patch.nextCompetitions.map(({ id }) => id)).toEqual(['eng_s2026'])
    expect(patch.nextMatches[0]!.date.slice(0, 10)).toBe('2026-08-16')
    expect(patch.seasonSnapshot).toBeUndefined()
    const ages = new Map(patch.rolledPlayers.map(({ id, age }) => [id, age]))
    expect(ages.get('eng-a-1')).toBe(23)
    expect(ages.get('bra-a-1')).toBe(22)
    expect(patch.updatedClubs.flatMap(({ trophies = [] }) => trophies)).toHaveLength(1)
  })

  it('makes the leagues of a country wait for each other', () => {
    const date = '2026-01-04T00:00:00.000Z'
    const first = league('one', 'BRA', BRAZIL, 2026, date)
    const second = league('two', 'BRA', BRAZIL, 2026, date)
    const done = first.matches.map((match) => ({ ...match, status: 'simulated' as const, result: { homeGoals: 0, awayGoals: 0 } }))
    const due = competitionsToRenew(
      [first.competition, second.competition],
      new Map<string, Match[]>([
        [first.competition.id, done],
        [second.competition.id, second.matches],
      ]),
      '2027-01-03T00:00:00.000Z',
    )
    expect(due).toEqual([])
  })

  it('keeps the season of a cup for its next edition', () => {
    const clubs = ['a', 'b', 'c', 'd'].map((id) => club(id, 'x'))
    const edition = createCupEdition({
      id: 'cup',
      name: 'Cup',
      country: '',
      format: { season: EUROPE, phases: [{ weeks: [0], entries: [{ from: 'clubs', clubIds: ['a', 'b', 'c', 'd'] }] }, { weeks: [2] }] },
      seasonId: '2025',
      startDate: new Date('2025-08-20'),
      seed: 1,
      clubs,
      leagueClubIds: () => [],
      isFirstSeason: true,
    })!
    expect(edition.competition.rules.season).toEqual(EUROPE)
  })
})
