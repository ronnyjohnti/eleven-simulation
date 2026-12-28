import type { Round } from '@eleven/shared-types'

export interface CalendarMatch {
  homeClubId: string
  awayClubId: string
  date: string
}

export interface CalendarRound extends Round {
  matches: CalendarMatch[]
}

/** One round a week: a season with more rounds than this would not end within the year. */
const MAX_ROUNDS = 50

/** How many rounds a league has: clubs meet twice, unless it is told not to or there is no time. */
export function leagueRounds(clubCount: number, turns?: 1 | 2): number {
  const once = clubCount % 2 === 0 ? clubCount - 1 : clubCount
  return turns !== 1 && once * 2 <= MAX_ROUNDS ? once * 2 : once
}

/**
 * Generates a league calendar in which everyone meets twice, home and away. Leagues too large
 * for that, such as the 30 clubs of Argentina, meet only once.
 *
 * @param clubIds List of club IDs participating in the league
 * @param startDate The starting date of the first round
 * @param turns How many times everyone meets; twice only when it fits in the year
 * @param lastDate Rounds are spread until this day; without it, there is one a week
 * @returns Array of CalendarRound objects containing scheduled matches
 */
export function generateLeagueCalendar(
  clubIds: string[],
  startDate: Date,
  turns?: 1 | 2,
  lastDate?: Date,
): CalendarRound[] {
  if (clubIds.length < 2) {
    return []
  }

  const teams = [...clubIds]
  // Add a BYE team if the number of clubs is odd, in the fixed place, where it breaks no sequence
  if (teams.length % 2 !== 0) {
    teams.unshift('BYE')
  }

  const N = teams.length
  const numRounds = N - 1
  const meetTwice = leagueRounds(clubIds.length, turns) > numRounds
  const firstHalf: { home: string; away: string }[][] = []

  // Generate first half using polygon method
  for (let r = 0; r < numRounds; r++) {
    const roundMatches: { home: string; away: string }[] = []

    for (let i = 0; i < N / 2; i++) {
      const t1 = teams[i]
      const t2 = teams[N - 1 - i]

      if (t1 && t2 && t1 !== 'BYE' && t2 !== 'BYE') {
        // Nobody stays long at home or away: the fixed team (index 0) changes sides every round,
        // and the others, who move one place each round, do it by the place they are in
        if ((i === 0 ? r : i) % 2 !== 0) {
          roundMatches.push({ home: t2, away: t1 })
        } else {
          roundMatches.push({ home: t1, away: t2 })
        }
      }
    }

    firstHalf.push(roundMatches)

    // Rotate teams: index 0 stays fixed, the rest rotate clockwise
    const last = teams.pop()!
    teams.splice(1, 0, last)
  }

  // Generate second half by mirroring first half with inverted home/away
  const secondHalf = firstHalf.map((round) =>
    round.map((match) => ({ home: match.away, away: match.home }))
  )

  const allRounds = meetTwice ? [...firstHalf, ...secondHalf] : firstHalf
  const calendarRounds: CalendarRound[] = []
  const weeks = lastDate
    ? Math.floor((lastDate.getTime() - startDate.getTime()) / (7 * 24 * 60 * 60 * 1000))
    : 0
  const lastWeek = Math.max(allRounds.length - 1, weeks)

  allRounds.forEach((matchPairs, index) => {
    const roundNumber = index + 1
    const currentDate = new Date(startDate)
    const week = Math.round((index * lastWeek) / Math.max(1, allRounds.length - 1))
    currentDate.setUTCDate(currentDate.getUTCDate() + week * 7)
    const matches: CalendarMatch[] = []
    const matchIds: string[] = []

    matchPairs.forEach((pair) => {
      const dateIso = currentDate.toISOString()
      matches.push({
        homeClubId: pair.home,
        awayClubId: pair.away,
        date: dateIso,
      })

      // Create a deterministic temporary match ID containing the schedule info
      // Useful for tests and easily mappable to real Match objects in the game
      matchIds.push(`match_${roundNumber}_${pair.home}_${pair.away}`)
    })

    calendarRounds.push({
      number: roundNumber,
      matchIds,
      matches,
    })
  })

  return calendarRounds
}
