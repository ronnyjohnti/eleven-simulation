import { describe, expect, it } from 'vitest'
import type { Club, Competition, CupFormat, CupPhase, Match } from '@eleven/shared-types'
import {
  createCupEdition,
  cupPhaseSizes,
  findCupFormatProblem,
  groupTables,
  inDrawOrder,
  payPrizes,
  progressCup,
} from '../src/index'
import { getCupStage } from '../src/competition/cup'
import { updateDiscipline } from '../src/competition/discipline'

const clubsOf = (count: number) =>
  Array.from(
    { length: count },
    (_, i) => ({ id: `c${i}`, name: `Club ${i}`, countryCode: 'XXX', reputation: 95 - i }) as Club,
  )
const weeks = (first: number, count: number) => Array.from({ length: count }, (_, i) => first + i)

const create = (format: CupFormat, count: number, extra = {}) =>
  createCupEdition({
    id: 'cup',
    name: 'Cup',
    country: '',
    format,
    seasonId: '2027',
    startDate: new Date('2027-01-06T00:00:00.000Z'),
    seed: 5,
    clubs: clubsOf(count),
    leagueClubIds: () => [],
    isFirstSeason: true,
    ...extra,
  })!

/** Plays the cup to the end, week by week, and gives the matches of each phase. */
function play(format: CupFormat, count: number) {
  const created = create(format, count)
  let cup = created.competition
  const matches = new Map(created.matches.map((match) => [match.id, match]))
  const earned = new Map<string, number>()
  let date = '2027-01-03T00:00:00.000Z'
  for (let week = 0; week < 60 && !cup.championId; week++) {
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
      clubs: clubsOf(count),
    })
    if (!progress) continue
    cup = progress.cup
    for (const { clubId, amount } of progress.prizes) {
      earned.set(clubId, (earned.get(clubId) ?? 0) + amount)
    }
    for (const match of [...progress.updatedMatches, ...progress.newMatches]) {
      matches.set(match.id, match)
    }
  }
  const phases = cup.rounds.map(({ matchIds }) => matchIds.map((id) => matches.get(id)!))
  return { cup, phases, earned }
}

const clubsIn = (matches: Match[]) => new Set(matches.flatMap((m) => [m.homeClubId, m.awayClubId]))

describe('cups with groups', () => {
  const phases: CupPhase[] = [
    {
      kind: 'groups',
      groups: 8,
      turns: 2,
      weeks: weeks(0, 6),
      entries: [{ from: 'ranking', clubs: 32 }],
      qualify: [{ places: [1, 2] }],
      prize: 100,
      winPrize: 10,
      drawPrize: 5,
    },
    { weeks: [8, 9], draw: 'seeded', prize: 200 },
    { weeks: [11, 12] },
    { weeks: [14, 15] },
    { weeks: [18] },
  ]
  const { cup, phases: played, earned } = play(
    { phases, prizes: { champion: 1000, runnerUp: 500 } },
    32,
  )
  const tables = groupTables(played[0]!)

  it('plays home and away inside each group, with the strongest clubs apart', () => {
    expect(findCupFormatProblem(phases, () => 0)).toBeNull()
    expect(cupPhaseSizes(phases, () => 0)).toEqual([32, 16, 8, 4, 2])
    expect(played.map((matches) => matches.length)).toEqual([96, 16, 8, 4, 1])
    expect(tables).toHaveLength(8)
    for (const { rows } of tables) {
      expect(rows.map((row) => row.played)).toEqual([6, 6, 6, 6])
      expect(rows.filter(({ clubId }) => Number(clubId.slice(1)) < 8)).toHaveLength(1)
    }
    expect(played[0]!.some((match) => match.result?.penalties)).toBe(false)
    expect(cup.rounds.map(({ number }) => getCupStage(cup, number))).toEqual([
      'groups', 'roundOf16', 'quarterFinal', 'semiFinal', 'final',
    ])
  })

  it('sends the first two of each group on, winners against runners-up of other groups', () => {
    const winners = new Set(tables.map(({ rows }) => rows[0]!.clubId))
    const runnersUp = new Set(tables.map(({ rows }) => rows[1]!.clubId))
    const groupOf = new Map(
      tables.flatMap(({ group, rows }) => rows.map(({ clubId }) => [clubId, group] as const)),
    )
    expect(clubsIn(played[1]!)).toEqual(new Set([...winners, ...runnersUp]))
    for (const second of played[1]!.filter(({ leg }) => leg === 2)) {
      expect(winners.has(second.homeClubId)).toBe(true)
      expect(runnersUp.has(second.awayClubId)).toBe(true)
      expect(groupOf.get(second.homeClubId)).not.toBe(groupOf.get(second.awayClubId))
    }
  })

  it('pays for playing, for results and for the title', () => {
    const total = [...earned.values()].reduce((sum, amount) => sum + amount, 0)
    // Every match shares 10 for a win or 5 + 5 for a draw
    expect(total).toBe(32 * 100 + 96 * 10 + 16 * 200 + 1000 + 500)
    const [club] = payPrizes(
      [{ id: 'a', finances: { balance: 1, revenues: [] } } as unknown as Club],
      [{ clubId: 'a', amount: 30, text: { key: 'x' } }],
      '2027-01-01',
    )
    expect(club!.finances.balance).toBe(31)
    expect(club!.finances.revenues[0]).toMatchObject({ amount: 30, category: 'prize' })
  })

  it('clears yellow cards only after the last matchday of the phase', () => {
    const rules = { yellowCardBans: [], clearYellowsAfterRound: 1 }
    const booked = { yellowCards: 1, redCards: 0 } as never
    expect(updateDiscipline(undefined, booked, 1, rules, false).yellowCards).toBe(1)
    expect(updateDiscipline(undefined, booked, 1, rules, true).yellowCards).toBe(0)
  })
})

describe('cups with a single table', () => {
  it('plays the format of the Champions League', () => {
    const phases: CupPhase[] = [
      {
        kind: 'swiss',
        weeks: weeks(0, 8),
        entries: [{ from: 'ranking', clubs: 36 }],
        qualify: [{ places: [1, 8], phase: 3 }, { places: [9, 24] }],
      },
      { weeks: [10, 11], draw: 'seeded' },
      { weeks: [13, 14] },
      { weeks: [16, 17] },
      { weeks: [19, 20] },
      { weeks: [23] },
    ]
    expect(findCupFormatProblem(phases, () => 0)).toBeNull()
    const { cup, phases: played } = play({ phases }, 36)
    const [{ rows } = { rows: [] }] = groupTables(played[0]!)
    expect(rows).toHaveLength(36)
    expect(rows.every((row) => row.played === 8)).toBe(true)
    // Nobody meets twice, and home matches are shared out
    const pairs = played[0]!.map((m) => [m.homeClubId, m.awayClubId].sort().join())
    expect(new Set(pairs).size).toBe(144)
    for (const { clubId } of rows) {
      const homes = played[0]!.filter((match) => match.homeClubId === clubId).length
      expect(homes).toBeGreaterThanOrEqual(3)
      expect(homes).toBeLessThanOrEqual(5)
    }
    const ids = rows.map(({ clubId }) => clubId)
    expect(clubsIn(played[1]!)).toEqual(new Set(ids.slice(8, 24)))
    expect(ids.slice(0, 8).every((id) => clubsIn(played[2]!).has(id))).toBe(true)
    expect(played.map((matches) => matches.length)).toEqual([144, 16, 16, 8, 4, 1])
    expect(cup.championId).toBeDefined()
  })

  it('crowns the leader when the last phase is a table', () => {
    const phases: CupPhase[] = [
      { weeks: [0], entries: [{ from: 'ranking', clubs: 8 }] },
      { kind: 'groups', groups: 1, weeks: weeks(2, 3) },
    ]
    expect(findCupFormatProblem(phases, () => 0)).toBeNull()
    const { cup, phases: played } = play({ phases }, 8)
    expect(cup.championId).toBe(groupTables(played[1]!)[0]!.rows[0]!.clubId)
  })
})

describe('ways into a cup', () => {
  const league = ['c3', 'c1', 'c0', 'c2']
  const format: CupFormat = {
    phases: [
      {
        weeks: [0],
        entries: [
          { from: 'clubs', clubIds: ['c3', 'c9'] },
          { from: 'league', leagueId: 'top', places: [1, 2] },
        ],
      },
      { weeks: [2] },
    ],
  }
  const entered = (competition: Competition) => [...competition.clubIds].sort()

  it('takes named clubs and the best places of the last season', () => {
    const { competition } = create(format, 10, {
      leagueClubIds: () => league,
      leagueTable: () => league,
    })
    // c3 already has a place, so the next one in the table gets it
    expect(entered(competition)).toEqual(['c0', 'c1', 'c3', 'c9'])
  })

  it('uses reputation for the places when there was no season before', () => {
    const { competition } = create(format, 10, { leagueClubIds: () => league })
    expect(entered(competition)).toEqual(['c0', 'c1', 'c3', 'c9'])
  })

  it('follows who the database says that qualified, only in the first edition', () => {
    const [opening, final] = format.phases
    const named: CupFormat = {
      ...format,
      phases: [
        {
          ...opening!,
          entries: [
            { from: 'clubs', clubIds: ['c3', 'c9'] },
            // One is not in the league, so the best of the others completes the places
            { from: 'league', leagueId: 'top', places: [1, 2], clubIds: ['c2', 'c8'] },
          ],
        },
        final!,
      ],
    }
    const enteredIn = (isFirstSeason: boolean) =>
      entered(create(named, 10, { leagueClubIds: () => league, isFirstSeason }).competition)
    expect(enteredIn(true)).toEqual(['c0', 'c2', 'c3', 'c9'])
    expect(enteredIn(false)).toEqual(['c0', 'c1', 'c3', 'c9'])
  })
})

describe('cups that depend on other cups', () => {
  const league = ['c3', 'c1', 'c0', 'c2', 'c4', 'c5']
  const champions: CupFormat = {
    phases: [
      {
        weeks: [0],
        entries: [
          { from: 'cup', cupId: 'other', leagueId: 'top', clubIds: ['c5'] },
          { from: 'clubs', clubIds: ['c9'] },
          { from: 'league', leagueId: 'top', places: [1, 2] },
        ],
      },
      { weeks: [2] },
    ],
  }
  const entered = (format: CupFormat, extra: object) =>
    [
      ...create(format, 10, {
        leagueClubIds: () => league,
        leagueTable: () => league,
        isFirstSeason: false,
        ...extra,
      }).competition.clubIds,
    ].sort()

  it('gives a place to the champion of another cup', () => {
    expect(cupPhaseSizes(champions.phases, () => 6)).toEqual([4, 2])
    expect(entered(champions, { cupChampion: () => 'c2' })).toEqual(['c1', 'c2', 'c3', 'c9'])
    // The champion is also in the table, so the ones below move up
    expect(entered(champions, { cupChampion: () => 'c3' })).toEqual(['c0', 'c1', 'c3', 'c9'])
  })

  it('gives the place to the league without a champion, or when he is already in', () => {
    const expected = ['c0', 'c1', 'c3', 'c9']
    expect(entered(champions, {})).toEqual(expected)
    expect(entered(champions, { cupChampion: () => 'c9' })).toEqual(expected)
    // The database names the champion of the first edition
    expect(entered(champions, { isFirstSeason: true, leagueTable: undefined })).toContain('c5')
  })

  it('leaves out who plays another cup, and fills the places', () => {
    const second = { ...champions, notInCups: ['first'] }
    const cups = { cupChampion: () => 'c3', cupClubIds: () => ['c3', 'c1', 'c9'] }
    expect(entered(second, cups)).toEqual(['c0', 'c2', 'c4', 'c5'])
    expect(create(second, 10, { leagueClubIds: () => league }).competition.rules.notInCups).toEqual([
      'first',
    ])
    const order = inDrawOrder([second, champions], (format) => format)
    expect(order).toEqual([champions, second])
  })
})

describe('formats that cannot be played', () => {
  const group = (extra: Partial<CupPhase>): CupPhase => ({
    kind: 'groups',
    groups: 2,
    weeks: weeks(0, 3),
    entries: [{ from: 'ranking', clubs: 8 }],
    qualify: [{ places: [1, 1] }],
    ...extra,
  })
  it.each([
    ['unevenGroups', group({ groups: 3 })],
    ['matchdays', group({ turns: 2 })],
    ['qualifiers', group({ qualify: [] })],
    ['qualifiers', group({ qualify: [{ places: [1, 5] }] })],
    ['qualifiers', group({ qualify: [{ places: [1, 1], phase: 1 }] })],
    ['matchdays', group({ kind: 'swiss', groups: 1, weeks: weeks(0, 8) })],
  ])('finds %s', (problem, phase) => {
    expect(findCupFormatProblem([phase, { weeks: [9] }], () => 0)).toEqual({ problem, phase: 1 })
  })

  it('accepts the best third places', () => {
    const phases = [
      group({
        groups: 6,
        entries: [{ from: 'ranking', clubs: 24 }],
        qualify: [{ places: [1, 2] }, { places: [3, 3], best: 4 }],
      }),
      { weeks: [4] },
    ]
    expect(cupPhaseSizes(phases, () => 0)).toEqual([24, 16])
  })
})
