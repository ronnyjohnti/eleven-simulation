import { describe, expect, it } from 'vitest'
import type { Club, CupDefinition, CupPhase } from '@eleven/shared-types'
import { importPayloadSchema, type DatabaseLeagueDefinition } from '@eleven/database-schema'
import { cupStatus } from './cupStatus'
import { CUP_TEMPLATES, cupTemplatePhases, phasesForClubs } from './cupTemplates'

const clubs = Array.from(
  { length: 40 },
  (_, i) =>
    ({ id: `c${i}`, countryCode: 'BRA', competitionId: i < 20 ? 'top' : 'second' }) as unknown as Club,
)
const leagues = [{ id: 'top' }, { id: 'second' }] as DatabaseLeagueDefinition[]
const cup = (phases: CupPhase[], extra: Partial<CupDefinition> = {}): CupDefinition => ({
  id: 'cup',
  name: 'Cup',
  country: 'BRA',
  phases,
  ...extra,
})
const statusOf = (definition: CupDefinition) => cupStatus(definition, leagues, clubs)

describe('cups made in the editor', () => {
  it.each(CUP_TEMPLATES)('has a %s template ready to play that survives the import', (template) => {
    const definition = cup(cupTemplatePhases(template), {
      prizes: { champion: 10, runnerUp: 5 },
      daysAfterLeague: 4,
    })
    expect(statusOf(definition)).toMatchObject({ key: 'ready', isReady: true })
    const database = { id: 'd', name: 'D', startDate: '2026-01-04', leagues: [], cups: [definition] }
    const imported = importPayloadSchema.parse({ version: '1', database })
    expect(imported.database?.cups?.[0]).toEqual(definition)
  })

  it.each([2, 3, 4, 7, 16, 19, 20, 36])('turns a league of %i clubs into a cup', (count) => {
    const ids = clubs.slice(0, count).map(({ id }) => id)
    expect(statusOf(cup(phasesForClubs(ids)))).toMatchObject({
      key: 'ready',
      params: { clubs: count },
    })
  })

  it('tells which clubs, places and entrants are missing', () => {
    const final = (entries: CupPhase['entries']) => cup([{ weeks: [0], entries: entries! }])
    expect(statusOf(final([{ from: 'clubs', clubIds: ['c1', 'nope'] }]))).toMatchObject({
      key: 'problems.unknownClubs',
      params: { clubs: 'nope' },
    })
    const places = (last: number) =>
      statusOf(final([{ from: 'league', leagueId: 'top', places: [last - 1, last] }]))
    expect(places(20).isReady).toBe(true)
    expect(places(21).key).toBe('problems.leaguePlaces')

    const champion = (extra: object) =>
      statusOf(final([{ from: 'cup', cupId: 'x', ...extra }, { from: 'clubs', clubIds: ['c1'] }]))
    expect(champion({}).key).toBe('problems.championPlace')
    expect(champion({ leagueId: 'top' }).isReady).toBe(true)
    expect(champion({ clubIds: ['c2'] }).isReady).toBe(true)

    const semiFinals = (country: string) =>
      cup([{ weeks: [0], entries: [{ from: 'ranking', clubs: 4 }] }, { weeks: [1] }], { country })
    expect(statusOf(semiFinals('ENG'))).toMatchObject({
      key: 'problems.missingClubs',
      params: { count: 4 },
    })
    expect(statusOf(semiFinals('')).isReady).toBe(true)
  })
})
