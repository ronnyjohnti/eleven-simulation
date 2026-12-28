import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { importPayloadSchema, type ImportPayload } from '@eleven/database-schema'
import type { Club, CupDefinition, Player } from '@eleven/shared-types'
import { cupTemplatePhases, TEMPLATE_SIZES, templateSize } from '@/utils/cupTemplates'
import { cupStatus } from '@/utils/cupStatus'
import { filterPlayers, noPlayerFilters } from '@/utils/patchFilters'
import { regionalGuests } from '@/utils/regionalCups'
import { createCareerWorld } from './career-competitions'
import { prepareBase, settleBase } from './patch-base'
import { removeClub, removeCompany, renameClub, transferPlayer } from './patch-records'

const real = JSON.parse(
  readFileSync('public/databases/eleven-real-world-2026.json', 'utf8'),
) as ImportPayload
/** The real base with only the league of Brazil, which is enough here and much faster. */
function brazil(): ImportPayload {
  const { database, clubs = [], players = [] } = structuredClone(real)
  const own = (clubs as Club[]).filter(({ countryCode }) => countryCode === 'BRA')
  const ids = new Set(own.map(({ id }) => id))
  return {
    version: '1',
    database: {
      ...database!,
      leagues: database!.leagues.filter(({ country }) => country === 'BRA'),
      cups: database!.cups!.filter(({ country }) => country === 'BRA'),
    },
    clubs: own,
    players: (players as Player[]).filter(({ clubId }) => ids.has(clubId ?? '')),
  } as ImportPayload
}
const clubIn = (payload: ImportPayload, id: string) =>
  (payload.clubs as Club[]).find((club) => club.id === id)!

describe('open base', () => {
  it('turns the texts of older bases into stadiums and companies', () => {
    const payload = brazil()
    delete payload.database!.stadiums
    delete payload.database!.companies
    for (const club of payload.clubs as Club[]) delete club.stadiumId
    clubIn(payload, 'flamengo').kitSponsors = { master: 'Betano', kitSupplier: 'Adidas' }
    clubIn(payload, 'vasco').kitSponsors = { master: 'betano' }
    prepareBase(payload)
    expect(payload.database!.companies).toEqual([
      { id: 'betano', name: 'Betano', type: 'brand' },
      { id: 'adidas', name: 'Adidas', type: 'supplier' },
    ])
    const { sponsors } = clubIn(payload, 'flamengo').finances
    expect(sponsors.map(({ type, companyId }) => [type, companyId])).toEqual([
      ['master', 'betano'],
      ['kit', 'adidas'],
    ])
    expect(sponsors[0]!.value).toBeGreaterThan(100_000)
    expect(clubIn(payload, 'flamengo').stadiumId).toBe(clubIn(payload, 'fluminense').stadiumId)
  })

  it('keeps stadiums, companies and deals through the import, and settles what is repeated', () => {
    const payload = brazil()
    prepareBase(payload)
    const maracana = payload.database!.stadiums!.find(({ name }) => name === 'Maracanã')!
    maracana.capacity = 70_000
    payload.database!.cups![0]!.deals = [{ role: 'title', companyId: 'betano', value: 10 }]
    settleBase(payload)
    expect(clubIn(payload, 'fluminense').stadium.capacity).toBe(70_000)
    const imported = importPayloadSchema.parse(JSON.parse(JSON.stringify(payload)))
    expect(imported.database!.stadiums).toEqual(payload.database!.stadiums)
    expect(imported.database!.companies).toEqual(payload.database!.companies)
    expect(imported.database!.cups![0]!.deals).toHaveLength(1)
  })

  it('changes clubs, players and companies wherever they are named', () => {
    const payload = brazil()
    prepareBase(payload)
    expect(renameClub(payload, 'vasco', 'flamengo')).toBe(false)
    expect(renameClub(payload, 'vasco', 'vasco-da-gama')).toBe(true)
    const squad = (payload.players as Player[]).filter(({ clubId }) => clubId === 'vasco-da-gama')
    expect(squad.length).toBeGreaterThan(10)
    expect(payload.database!.stadiums).toContainEqual(
      expect.objectContaining({ owner: { type: 'club', clubId: 'vasco-da-gama' } }),
    )

    const player = squad[0]!
    player.shirtNumber = 10
    transferPlayer(player, 'flamengo', [{ ...player, id: 'other' }])
    expect(player).toMatchObject({ clubId: 'flamengo' })
    expect(player.shirtNumber).toBeUndefined()

    removeClub(payload, 'vasco-da-gama')
    expect(squad[1]!.clubId).toBeNull()
    expect(payload.database!.stadiums!.some(({ name }) => /Janu/.test(name))).toBe(false)

    removeCompany(payload, 'globo')
    expect(payload.database!.leagues[0]!.broadcast!.companyIds).not.toContain('globo')
  })

  it('filters players by club, nationality, position, age and overall', () => {
    const payload = brazil()
    const players = payload.players as Player[]
    const base = {
      clubsById: new Map((payload.clubs as Club[]).map((club) => [club.id, club])),
      leagueIds: new Set(payload.database!.leagues.map(({ id }) => id)),
      date: payload.database!.startDate,
    }
    const found = filterPlayers(
      players,
      { ...noPlayerFilters(), leagueId: 'br-serie-a', position: 'GK', maxAge: 25 },
      'youngest',
      base,
    )
    expect(found.length).toBeGreaterThan(0)
    expect(found.every(({ positions }) => positions.some(({ code }) => code === 'GK'))).toBe(true)
    const [first] = filterPlayers(
      players,
      { ...noPlayerFilters(), clubId: 'flamengo', nationality: 'URU' },
      'overall',
      base,
    )
    expect(first?.clubId).toBe('flamengo')
  })
})

describe('regional cups', () => {
  const NORTHEAST = ['AL', 'BA', 'CE', 'MA', 'PB', 'PE', 'PI', 'RN', 'SE']

  it.each(Object.entries(TEMPLATE_SIZES))('makes the %s template with every size', (name, sizes) => {
    const template = name as keyof typeof TEMPLATE_SIZES
    const clubs = Array.from({ length: 64 }, (_, i) => ({ id: `c${i}`, countryCode: 'BRA' }) as Club)
    for (const size of sizes) {
      const cup = { id: 'c', name: 'C', country: 'BRA', phases: cupTemplatePhases(template, size) }
      expect(cupStatus(cup, [], clubs), `${size}`).toMatchObject({
        isReady: true,
        params: { clubs: size },
      })
    }
  })

  it('are played only by clubs of their states, and give a regional title', () => {
    const payload = brazil()
    const clubs = payload.clubs as Club[]
    const { database } = payload
    const guestClubs = regionalGuests(database!.cups!, clubs, 'BRA', NORTHEAST)
    const cup: CupDefinition = {
      id: 'copa-do-nordeste',
      name: 'Copa do Nordeste',
      country: 'BRA',
      states: NORTHEAST,
      guestClubs,
      deals: [
        { role: 'title', companyId: 'betano', value: 20 },
        { role: 'tv', companyId: 'gone', value: 20 },
      ],
      phases: cupTemplatePhases('groups', templateSize('groups', 16)),
    }
    expect(cupStatus(cup, database!.leagues, clubs).isReady).toBe(true)
    database!.cups!.push(cup)
    const world = createCareerWorld({
      definition: database!,
      clubs: clubs as never,
      players: payload.players as Player[],
      saveId: 's',
      playerClubId: 'bahia',
      leagueId: 'br-serie-a',
      baseDate: database!.startDate,
    } as Parameters<typeof createCareerWorld>[0])

    const played = world.competitions.find(({ id }) => id === cup.id)!
    const stateOf = new Map(world.clubs.map(({ id, state }) => [id, state]))
    expect(played.clubIds).toHaveLength(16)
    expect(played.clubIds.every((id) => NORTHEAST.includes(stateOf.get(id) ?? ''))).toBe(true)
    // The company that is not in the base any more leaves
    expect(played.rules.deals).toEqual([
      { role: 'title', companyId: 'betano', companyName: 'Betano', value: 20 },
    ])

    const flamengo = world.clubs.find(({ id }) => id === 'flamengo')!
    expect(flamengo.stadium).toMatchObject({ name: 'Maracanã', isRented: true })
    expect(flamengo.venueBooks!.rentPaid).toBeGreaterThan(0)
    // Its own old ground still costs, though nobody plays there
    expect(flamengo.venueBooks!.upkeep).toBe(4_000 * 60)
    const league = world.competitions.find(({ id }) => id === 'br-serie-a')!
    expect(league.rules.broadcast!.companyNames).toContain('Globo')
    expect(league.rules.broadcast!.companyNames).toContain(flamengo.finances.broadcast!.companyName)
  })
})
