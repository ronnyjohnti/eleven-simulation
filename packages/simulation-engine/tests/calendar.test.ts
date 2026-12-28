import { describe, it, expect } from 'vitest'
import { generateLeagueCalendar } from '../src/calendar'

describe('generateLeagueCalendar', () => {
  it('should generate a valid double round-robin for an even number of teams', () => {
    const teams = ['TeamA', 'TeamB', 'TeamC', 'TeamD']
    const startDate = new Date('2024-08-01T15:00:00Z')

    const rounds = generateLeagueCalendar(teams, startDate)

    // N = 4 teams. Total rounds should be (4 - 1) * 2 = 6
    expect(rounds).toHaveLength(6)

    // Each round should have N/2 = 2 matches
    rounds.forEach(round => {
      expect(round.matches).toHaveLength(2)
      expect(round.matchIds).toHaveLength(2)
    })

    // Verify every team plays every other team once home, once away
    const matchups: Record<string, number> = {}

    rounds.forEach(round => {
      round.matches.forEach(match => {
        const key = `${match.homeClubId}-vs-${match.awayClubId}`
        matchups[key] = (matchups[key] || 0) + 1
      })
    })

    // For 4 teams, 4 * 3 = 12 total matches. Each specific home-away matchup should occur exactly once.
    expect(Object.keys(matchups)).toHaveLength(12)
    Object.values(matchups).forEach(count => expect(count).toBe(1))
  })

  it('should generate a valid double round-robin for an odd number of teams', () => {
    const teams = ['TeamA', 'TeamB', 'TeamC', 'TeamD', 'TeamE']
    const startDate = new Date('2024-08-01T15:00:00Z')

    const rounds = generateLeagueCalendar(teams, startDate)

    // N = 5 teams, effectively 6 with BYE. Rounds = (6 - 1) * 2 = 10
    expect(rounds).toHaveLength(10)

    // Each round should have 2 matches (3 pairs including BYE, but BYE matches are omitted)
    rounds.forEach(round => {
      expect(round.matches).toHaveLength(2)
    })

    const matchups: Record<string, number> = {}

    rounds.forEach(round => {
      round.matches.forEach(match => {
        const key = `${match.homeClubId}-vs-${match.awayClubId}`
        matchups[key] = (matchups[key] || 0) + 1
      })
    })

    // For 5 teams, 5 * 4 = 20 total matches
    expect(Object.keys(matchups)).toHaveLength(20)
    Object.values(matchups).forEach(count => expect(count).toBe(1))
  })

  it('should increment dates by 7 days per round', () => {
    const teams = ['TeamA', 'TeamB', 'TeamC', 'TeamD']
    const startDate = new Date('2024-08-01T15:00:00Z')

    const rounds = generateLeagueCalendar(teams, startDate)

    const expectedDate = new Date(startDate)

    rounds.forEach((round) => {
      const expectedIso = expectedDate.toISOString()
      round.matches.forEach(match => {
        expect(match.date).toBe(expectedIso)
      })
      expectedDate.setDate(expectedDate.getDate() + 7)
    })
  })

  it('should return empty array for less than 2 teams', () => {
    expect(generateLeagueCalendar([], new Date())).toEqual([])
    expect(generateLeagueCalendar(['TeamA'], new Date())).toEqual([])
  })

  it('should make a league too large for two meetings a year meet once, sharing home matches', () => {
    const teams = Array.from({ length: 30 }, (_, index) => `Team${index}`)

    const rounds = generateLeagueCalendar(teams, new Date('2026-01-04T00:00:00Z'))
    const matches = rounds.flatMap((round) => round.matches)

    expect(rounds).toHaveLength(29)
    expect(
      new Set(matches.map((match) => [match.homeClubId, match.awayClubId].sort().join('-'))).size,
    ).toBe(435)
    expect(matches).toHaveLength(435)
    for (const team of teams) {
      const home = matches.filter((match) => match.homeClubId === team).length
      expect(home).toBeGreaterThanOrEqual(14)
      expect(home).toBeLessThanOrEqual(15)
    }
  })
})

describe('home and away matches of a league', () => {
  it.each([4, 5, 10, 18, 19, 20, 24])('alternate for all of the %i clubs', (count) => {
    const ids = Array.from({ length: count }, (_, index) => `c${index}`)
    const rounds = generateLeagueCalendar(ids, new Date('2027-01-01T00:00:00.000Z'))
    const pairs = rounds.flatMap(({ matches }) =>
      matches.map(({ homeClubId, awayClubId }) => `${homeClubId}-${awayClubId}`),
    )
    expect(new Set(pairs).size).toBe(count * (count - 1))
    for (const id of ids) {
      const venues = rounds.flatMap(({ matches }) => {
        const match = matches.find((item) => [item.homeClubId, item.awayClubId].includes(id))
        return match ? [match.homeClubId === id ? 'H' : 'A'] : []
      })
      const longest = Math.max(...venues.join('').match(/H+|A+/g)!.map((streak) => streak.length))
      expect(longest).toBeLessThanOrEqual(3)
      expect(venues.filter((venue) => venue === 'H')).toHaveLength(count - 1)
    }
  })
})
