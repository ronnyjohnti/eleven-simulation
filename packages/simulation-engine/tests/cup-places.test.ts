import { describe, expect, it } from 'vitest'
import type { Club, CupFormat, CupPhase, Match } from '@eleven/shared-types'
import { createCupEdition, playPast, progressCup, type CupEditionInput } from '../src'

const clubs = Array.from(
  { length: 24 },
  (_, index) =>
    ({
      id: `c${String(index).padStart(2, '0')}`,
      name: `Club ${index}`,
      countryCode: index % 3 === 0 ? 'BRA' : `X${index % 3}`,
      reputation: 90 - index,
      finances: { balance: 0, revenues: [], expenses: [] },
    }) as unknown as Club,
)
const ids = (from: number, to: number) => clubs.slice(from, to).map(({ id }) => id)
const edition = (id: string, format: CupFormat, input: Partial<CupEditionInput> = {}) =>
  createCupEdition({
    id,
    name: id,
    country: '',
    format,
    seasonId: '2027',
    startDate: new Date('2027-01-06T00:00:00.000Z'),
    seed: 5,
    clubs,
    leagueClubIds: () => ids(0, 8),
    isFirstSeason: false,
    ...input,
  })
const play = (matches: Match[]) =>
  matches.map((match): Match => ({
    ...match,
    status: 'simulated',
    // The best club by reputation, which comes first by id, always wins
    result: match.homeClubId < match.awayClubId ? { homeGoals: 1, awayGoals: 0 } : { homeGoals: 0, awayGoals: 1 },
  }))

const KNOCKOUT: CupPhase[] = [
  { weeks: [0], entries: [{ from: 'league', leagueId: 'l', places: [1, 4] }] },
  { weeks: [1] },
]
const table = ids(0, 8)

describe('places of a cup', () => {
  it('are kept for the champion, who takes the last one of his league', () => {
    const format = { phases: KNOCKOUT, championPhase: 1 }
    const entered = (champion: string) =>
      Object.keys(
        edition('cup', format, { leagueTable: () => table, cupChampion: () => champion })!
          .competition.entryPhases!,
      ).sort()
    expect(entered('c06')).toEqual(['c00', 'c01', 'c02', 'c06'])
    // Already in, he changes nothing; and one from elsewhere also gets in
    expect(entered('c01')).toEqual(ids(0, 4))
    expect(entered('c20')).toEqual(['c00', 'c01', 'c02', 'c20'])
    // Without the rule, only the league counts
    const without = edition('cup', { phases: KNOCKOUT }, { leagueTable: () => table, cupChampion: () => 'c20' })!
    expect(without.competition.clubIds).not.toContain('c20')
  })

  it('may go to the runner-up of another cup', () => {
    const phases: CupPhase[] = [
      {
        weeks: [0],
        entries: [
          { from: 'cup', cupId: 'other', place: 'champion', leagueId: 'l' },
          { from: 'cup', cupId: 'other', place: 'runnerUp', leagueId: 'l' },
        ],
      },
    ]
    const cup = edition('cup', { phases }, {
      leagueTable: () => table,
      cupChampion: (_, place) => (place === 'runnerUp' ? 'c10' : 'c09'),
    })!
    expect([...cup.competition.clubIds].sort()).toEqual(['c09', 'c10'])
  })

  it('go to past champions and then to the best campaigns, with a limit for each country', () => {
    const phases: CupPhase[] = [
      {
        weeks: [0],
        entries: [{ from: 'champions', cupId: 'other', editions: 4, clubs: 4, perCountry: 1 }],
      },
      { weeks: [1] },
    ]
    const cup = edition('cup', { phases }, {
      cupRanking: () => ({ champions: ['c00', 'c03'], others: ['c06', 'c01', 'c04', 'c02'] }),
    })!
    // Two champions from the same country are fine, but nobody else comes from there
    expect([...cup.competition.clubIds].sort()).toEqual(['c00', 'c01', 'c02', 'c03'])
  })
})

describe('clubs that come down from another cup', () => {
  const source = edition('big', {
    phases: [
      {
        kind: 'groups',
        groups: 2,
        weeks: [0, 1, 2],
        qualify: [{ places: [1, 2] }],
        entries: [{ from: 'clubs', clubIds: ids(0, 8) }],
      },
      { weeks: [4] },
      { weeks: [6] },
    ],
  })!
  const target = edition('small', {
    phases: [
      { weeks: [0], entries: [{ from: 'clubs', clubIds: ids(10, 14) }] },
      {
        weeks: [5],
        draw: 'seeded',
        entries: [{ from: 'cupPhase', cupId: 'big', phase: 1, places: [3, 3], clubs: 2 }],
      },
      { weeks: [7] },
    ],
  })!
  const base = { saveId: 's', playerClubId: 'none', date: '2027-01-24T00:00:00.000Z', clubs }

  it('enter the next phase once their own is over', () => {
    const played = play(target.matches)
    const waiting = progressCup({
      ...base,
      cup: target.competition,
      matches: played,
      findCup: () => ({ cup: source.competition, matches: source.matches }),
    })
    expect(waiting).toBeNull()

    const groups = play(source.matches)
    const after = progressCup({ ...base, cup: source.competition, matches: groups })!
    const progress = progressCup({
      ...base,
      cup: target.competition,
      matches: played,
      findCup: (id) => (id === 'big' ? { cup: after.cup, matches: groups } : undefined),
    })!
    const added = progress.cup.clubIds.filter((id) => !target.competition.clubIds.includes(id))
    expect(added).toHaveLength(2)
    expect(added.every((id) => source.competition.clubIds.includes(id))).toBe(true)
    expect(added.some((id) => after.cup.phaseClubs?.[2]?.includes(id))).toBe(false)
    const tie = new Set(progress.newMatches.flatMap((m) => [m.homeClubId, m.awayClubId]))
    expect(tie.size).toBe(4)
    expect(added.every((id) => tie.has(id))).toBe(true)
    expect(progress.cup.entryPhases).toMatchObject(Object.fromEntries(added.map((id) => [id, 2])))
  })

  it('give way to the best ones left when the other cup does not exist', () => {
    const progress = progressCup({ ...base, cup: target.competition, matches: play(target.matches) })!
    expect(progress.cup.clubIds).toEqual(expect.arrayContaining(['c00', 'c01']))
  })

  it('leaves alone what is not from the past', () => {
    const world = { competitions: [source.competition], matches: source.matches, clubs, players: [] }
    const same = playPast(world, { saveId: 's', playerClubId: '', date: '2027-01-03T00:00:00.000Z' })
    expect(same.matches).toEqual(source.matches)
  })
})
