import type { Match, Standing } from '@eleven/shared-types'

/**
 * Calculates league standings based on a list of matches and participating club IDs.
 * Matches that haven't been simulated (or lack a result) are ignored.
 *
 * Sorting rules:
 * 1. Points (descending)
 * 2. Goal Difference (descending)
 * 3. Goals For (descending)
 * 4. Club ID alphabetical (deterministic fallback)
 *
 * @param matches Array of matches from the competition
 * @param clubIds Array of all club IDs in the competition
 * @param pointsForWin Points awarded for a win (default: 3)
 * @returns Sorted array of Standing objects
 */
export function calculateStandings(
  matches: Match[],
  clubIds: string[],
  pointsForWin: number = 3
): Standing[] {
  const standingsMap = new Map<string, Standing>()

  // Initialize standings for all clubs
  for (const clubId of clubIds) {
    standingsMap.set(clubId, {
      clubId,
      played: 0,
      won: 0,
      drawn: 0,
      lost: 0,
      goalsFor: 0,
      goalsAgainst: 0,
      points: 0,
    })
  }

  // Process each match
  for (const match of matches) {
    // Only process matches with a valid result
    if (!match.result) {
      continue
    }

    const result = match.result
    const homeStanding = standingsMap.get(match.homeClubId)
    const awayStanding = standingsMap.get(match.awayClubId)

    // Update home team
    if (homeStanding) {
      homeStanding.played += 1
      homeStanding.goalsFor += result.homeGoals
      homeStanding.goalsAgainst += result.awayGoals

      if (result.homeGoals > result.awayGoals) {
        homeStanding.won += 1
        homeStanding.points += pointsForWin
      } else if (result.homeGoals === result.awayGoals) {
        homeStanding.drawn += 1
        homeStanding.points += 1
      } else {
        homeStanding.lost += 1
      }
    }

    // Update away team
    if (awayStanding) {
      awayStanding.played += 1
      awayStanding.goalsFor += result.awayGoals
      awayStanding.goalsAgainst += result.homeGoals

      if (result.awayGoals > result.homeGoals) {
        awayStanding.won += 1
        awayStanding.points += pointsForWin
      } else if (result.awayGoals === result.homeGoals) {
        awayStanding.drawn += 1
        awayStanding.points += 1
      } else {
        awayStanding.lost += 1
      }
    }
  }

  // Convert to array and sort
  const standings = Array.from(standingsMap.values())

  standings.sort((a, b) => {
    // 1. Points
    if (a.points !== b.points) {
      return b.points - a.points
    }

    // 2. Goal Difference
    const gdA = a.goalsFor - a.goalsAgainst
    const gdB = b.goalsFor - b.goalsAgainst
    if (gdA !== gdB) {
      return gdB - gdA
    }

    // 3. Goals For
    if (a.goalsFor !== b.goalsFor) {
      return b.goalsFor - a.goalsFor
    }

    // 4. Alphabetical by club ID (deterministic fallback)
    return a.clubId.localeCompare(b.clubId)
  })

  return standings
}
