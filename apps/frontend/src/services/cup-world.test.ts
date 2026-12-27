import 'fake-indexeddb/auto'
import { readFileSync } from 'node:fs'
import Dexie from 'dexie'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { Club, Competition, CupDefinition, Match, Player } from '@eleven/shared-types'
import { COPA_DO_BRASIL, importPayloadSchema } from '@eleven/database-schema'
import { createCupEdition, generateCupDraw } from '@eleven/simulation-engine'
import { createFirstCup, missingCupWorld, updateCupWorld } from './cup-world'

type CupDb = Dexie & {
  clubs: Dexie.Table<Club, string>
  players: Dexie.Table<Player, string>
  competitions: Dexie.Table<Competition, string>
  matches: Dexie.Table<Match, string>
}

const clubs = Array.from(
  { length: 40 },
  (_, i) => ({ id: `league-${i}`, name: `Club ${i}`, countryCode: 'BRA', reputation: 90 - i }) as Club,
)
const topLeagueClubIds = clubs.slice(0, 20).map((club) => club.id)

describe('careers from before the 2027 cup', () => {
  let db: CupDb

  beforeEach(async () => {
    db = new Dexie(`cup-world-${Math.random()}`) as CupDb
    db.version(1).stores({
      clubs: 'id',
      players: 'id, clubId',
      competitions: 'id',
      matches: 'id, competitionId',
    })
    // The old cup of 40 clubs, with the quarter-finals drawn as single matches
    const old = createCupEdition({
      id: 'br-copa',
      name: 'Copa do Brasil',
      country: 'BRA',
      format: { phases: [] },
      seasonId: '2026',
      startDate: new Date('2026-01-07T00:00:00.000Z'),
      seed: 1,
      clubs,
      leagueClubIds: () => [],
      isFirstSeason: true,
    })!
    delete old.competition.rules.nextCupFormat
    const quarterFinals = generateCupDraw(
      clubs.slice(0, 8).map((club) => club.id),
      new Date('2026-04-08T00:00:00.000Z'),
      1,
      4,
    )
    await db.clubs.bulkPut(clubs)
    await db.matches.bulkPut(quarterFinals.matches)
    await db.competitions.bulkPut([
      { ...old.competition, rounds: [...old.competition.rounds, quarterFinals.round] },
      { id: 'br-serie-a', type: 'league', seasonId: '2026', country: 'BRA', clubIds: topLeagueClubIds } as Competition,
    ])
  })

  afterEach(async () => {
    db.close()
    await Dexie.delete(db.name)
  })

  it('gets the missing clubs with squads, and second legs, only once', async () => {
    await updateCupWorld(db)
    expect(await db.clubs.count()).toBe(128)
    expect(await db.players.where('clubId').equals('galvez').count()).toBe(20)
    expect((await db.clubs.get('galvez'))?.state).toBe('AC')
    const legs = await db.matches.toArray()
    expect(legs.map((match) => match.leg).sort()).toEqual([1, 1, 1, 1, 2, 2, 2, 2])
    expect((await db.competitions.get('br-copa'))?.rounds.at(-1)?.matchIds).toHaveLength(8)

    const played = (await db.players.where('clubId').equals('galvez').first())!
    await db.players.put({ ...played, fitness: 12 })
    await updateCupWorld(db)
    expect(await db.clubs.count()).toBe(128)
    expect(await db.matches.count()).toBe(8)
    expect((await db.players.get(played.id))?.fitness).toBe(12)

    // The save now has the format of the next edition, and every club it needs
    const cup = (await db.competitions.get('br-copa'))!
    const next = createCupEdition({
      id: 'br-copa_s2027',
      name: cup.name,
      country: 'BRA',
      format: cup.rules.nextCupFormat!,
      seasonId: '2027',
      startDate: new Date('2027-01-08T00:00:00.000Z'),
      seed: 2,
      clubs: await db.clubs.toArray(),
      leagueClubIds: () => topLeagueClubIds,
      isFirstSeason: false,
    })!
    expect(next.competition.clubIds).toHaveLength(128)
    expect(next.competition.rules.cupPhases).toEqual(COPA_DO_BRASIL.phases)
    expect(next.matches).toHaveLength(20)
  })
})

describe('cups of a database', () => {
  const leagues = [{ id: 'br-serie-a', country: 'BRA', clubIds: topLeagueClubIds }]
  const season = { id: '2026', startDate: '2026-01-04T00:00:00.000Z', seed: 3 }

  it('come in the real world patch with the 2027 format, and survive the import', () => {
    const file = readFileSync('public/databases/eleven-real-world-2026.json', 'utf8')
    const { database, clubs: patchClubs } = importPayloadSchema.parse(JSON.parse(file))
    expect(database?.cups?.[0]).toEqual(COPA_DO_BRASIL)
    const inBrazil = patchClubs?.filter((club) => club.countryCode === 'BRA') ?? []
    expect(inBrazil.length).toBeGreaterThanOrEqual(40)
    expect(inBrazil.every((club) => typeof club['state'] === 'string')).toBe(true)
  })

  it('bring the real clubs of the continental cups of the patch', () => {
    const file = readFileSync('public/databases/eleven-real-world-2026.json', 'utf8')
    const { database, clubs: patchClubs, players } = importPayloadSchema.parse(JSON.parse(file))
    const world = { clubs: patchClubs as unknown as Club[], leagues: database!.leagues }
    const cups = database!.cups as CupDefinition[]
    const [, libertadores, champions, sudamericana, europa, worldCup, superCup] = cups
    for (const cup of cups.slice(1)) {
      const everyone = { ...world, players: players as unknown as Player[] }
      expect(missingCupWorld(cup, everyone, 2026).clubs).toEqual([])
    }
    const first = createFirstCup(libertadores!, world, season)!.competition
    expect(first.rules.cupPhases).toHaveLength(8)
    expect(first.clubIds).toHaveLength(47)
    // Who really qualified, and not only the clubs with the best reputation
    expect(first.entryPhases).toMatchObject({ mirassol: 4, platense: 4, bahia: 2, penarol: 4 })
    const europe = createFirstCup(champions!, world, season)!
    expect(europe.competition.clubIds).toHaveLength(36)
    expect(europe.competition.clubIds).toEqual(expect.arrayContaining(['tottenham', 'psg', 'pafos']))
    expect(europe.matches).toHaveLength(144)

    const drawn = [first, europe.competition]
    const second = createFirstCup(sudamericana!, world, season, drawn)!.competition
    // The other twelve come down from the Libertadores during the season
    expect(second.clubIds).toHaveLength(44)
    expect(second.clubIds).toEqual(expect.arrayContaining(['sao-paulo', 'tigre', 'olimpia']))
    expect(second.clubIds.filter((id) => first.clubIds.includes(id))).toEqual([])
    const { clubIds } = createFirstCup(europa!, world, season, drawn)!.competition
    expect(clubIds).toHaveLength(36)
    expect(clubIds.filter((id) => europe.competition.clubIds.includes(id))).toEqual([])
    // The champions of America and Europe wait for the others
    const { entryPhases } = createFirstCup(worldCup!, world, season, drawn)!.competition
    expect(entryPhases).toMatchObject({ pyramids: 1, 'cruz-azul': 2, flamengo: 2, psg: 4 })
    const four = createFirstCup(superCup!, world, season, drawn)!.competition
    expect(four.clubIds).toHaveLength(32)
    expect(four.clubIds).toEqual(expect.arrayContaining(['chelsea', 'al-hilal', 'wydad']))
    expect(four.rules.season).toMatchObject({ everyYears: 4, editionYear: 2025 })
  })

  it('follow what a modder writes, using the squads of the patch', () => {
    const cup: CupDefinition = {
      id: 'my-cup',
      name: 'My Cup',
      country: 'BRA',
      phases: [
        { weeks: [1], entries: [{ from: 'ranking', clubs: 24 }] },
        { weeks: [2, 3], entries: [{ from: 'league', leagueId: 'br-serie-a' }] },
        { weeks: [5] },
        { weeks: [7] },
        { weeks: [9] },
        { weeks: [11] },
      ],
      guestClubs: ['g1', 'g2', 'g3', 'g4', 'g5'].map((id) => ({
        id,
        name: id,
        shortName: id,
        reputation: 40,
      })),
    }
    const mine = { id: 'mine', clubId: 'g1' } as Player
    const guests = missingCupWorld(cup, { clubs, players: [mine], leagues }, 2026)
    expect(guests.clubs.map(({ id }) => id)).toEqual(['g1', 'g2', 'g3', 'g4'])
    expect(guests.clubs[0]?.playerIds).toEqual(['mine'])
    expect(guests.players).toHaveLength(60)

    const world = { clubs: [...clubs, ...guests.clubs], leagues }
    const { competition, matches } = createFirstCup(cup, world, season)!
    expect(competition.name).toBe('My Cup')
    expect(competition.rules.cupPhases).toEqual(cup.phases)
    expect(competition.clubIds).toHaveLength(44)
    expect(matches).toHaveLength(12)
    expect(matches[0]?.date.slice(0, 10)).toBe('2026-01-14')
  })
})
