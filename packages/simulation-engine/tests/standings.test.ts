import { describe, it, expect } from 'vitest'
import { calculateStandings } from '../src/competition/standings'
import type { Match } from '@eleven/shared-types'

function createMockMatch(
  homeClubId: string,
  awayClubId: string,
  homeGoals?: number,
  awayGoals?: number
): Match {
  const match = {
    id: `match-${homeClubId}-${awayClubId}`,
    competitionId: 'comp-1',
    round: 1,
    homeClubId,
    awayClubId,
    date: new Date().toISOString(),
    status: (homeGoals !== undefined && awayGoals !== undefined) ? 'simulated' : 'scheduled',
    events: [],
    tactics: {
      home: { formation: '4-4-2', style: 'balanced', instructions: [], lineup: [], substitutes: [] },
      away: { formation: '4-4-2', style: 'balanced', instructions: [], lineup: [], substitutes: [] }
    },
    stats: {
      homePossession: 50, awayPossession: 50,
      homeShots: 0, awayShots: 0,
      homeShotsOnTarget: 0, awayShotsOnTarget: 0,
      homeFouls: 0, awayFouls: 0,
      homeYellowCards: 0, awayYellowCards: 0,
      homeRedCards: 0, awayRedCards: 0,
      homexG: 0, awayxG: 0
    },
    seed: 123
  } as Match

  if (homeGoals !== undefined && awayGoals !== undefined) {
    match.result = { homeGoals, awayGoals }
  }

  return match
}

describe('calculateStandings', () => {
  it('should initialize correctly with no played matches', () => {
    const clubIds = ['TeamA', 'TeamB', 'TeamC']
    const matches: Match[] = [
      createMockMatch('TeamA', 'TeamB'),
      createMockMatch('TeamB', 'TeamC')
    ]

    const standings = calculateStandings(matches, clubIds)

    expect(standings).toHaveLength(3)
    standings.forEach(st => {
      expect(st.played).toBe(0)
      expect(st.won).toBe(0)
      expect(st.drawn).toBe(0)
      expect(st.lost).toBe(0)
      expect(st.goalsFor).toBe(0)
      expect(st.goalsAgainst).toBe(0)
      expect(st.points).toBe(0)
    })
  })

  it('should correctly calculate points, wins, draws, losses', () => {
    const clubIds = ['A', 'B', 'C', 'D']
    const matches: Match[] = [
      createMockMatch('A', 'B', 2, 1), // A wins
      createMockMatch('C', 'D', 1, 1), // C, D draw
      createMockMatch('B', 'C', 0, 2)  // C wins
    ]

    const standings = calculateStandings(matches, clubIds)

    const getTeam = (id: string) => standings.find(s => s.clubId === id)!

    const teamC = getTeam('C')
    expect(teamC.points).toBe(4) // 1 win, 1 draw
    expect(teamC.won).toBe(1)
    expect(teamC.drawn).toBe(1)
    expect(teamC.goalsFor).toBe(3)
    expect(teamC.goalsAgainst).toBe(1)

    const teamA = getTeam('A')
    expect(teamA.points).toBe(3) // 1 win
    expect(teamA.won).toBe(1)

    const teamD = getTeam('D')
    expect(teamD.points).toBe(1) // 1 draw
    expect(teamD.drawn).toBe(1)

    const teamB = getTeam('B')
    expect(teamB.points).toBe(0) // 2 losses
    expect(teamB.lost).toBe(2)
  })

  it('should sort by points, then GD, then GF, then ID', () => {
    const clubIds = ['A', 'B', 'C', 'D', 'E']

    // Scenarios:
    // A: 3 pts, GF: 2, GA: 0, GD: +2
    // B: 3 pts, GF: 3, GA: 2, GD: +1
    // C: 3 pts, GF: 4, GA: 3, GD: +1
    // D: 3 pts, GF: 4, GA: 3, GD: +1 (same as C, ID fallback)
    // E: 0 pts

    const matches: Match[] = [
      createMockMatch('A', 'E', 2, 0),
      createMockMatch('B', 'E', 3, 2),
      createMockMatch('C', 'E', 4, 3),
      createMockMatch('D', 'E', 4, 3)
    ]

    const standings = calculateStandings(matches, clubIds)

    expect(standings[0]?.clubId).toBe('A') // Best GD (+2)
    expect(standings[1]?.clubId).toBe('C') // GD +1, GF 4, beats D alphabetically
    expect(standings[2]?.clubId).toBe('D') // GD +1, GF 4
    expect(standings[3]?.clubId).toBe('B') // GD +1, GF 3
    expect(standings[4]?.clubId).toBe('E') // 0 points
  })

  it('should support custom pointsForWin', () => {
    const clubIds = ['A', 'B']
    const matches: Match[] = [
      createMockMatch('A', 'B', 1, 0)
    ]

    // Older system where win is 2 points
    const standings = calculateStandings(matches, clubIds, 2)

    const teamA = standings.find(s => s.clubId === 'A')!
    expect(teamA.points).toBe(2)
  })
})
