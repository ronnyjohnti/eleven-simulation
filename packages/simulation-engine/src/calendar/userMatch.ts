import type { Club, Competition, Match, MatchStats, Player, TacticalSetup } from '@eleven/shared-types'
import { extraTimeFrom } from '../competition/cupTie'
import { isBigMatch } from '../match/bigMatch'
import { planComputerTactics } from '../match/computerTactics'
import { foreignerRule } from '../match/foreigners'
import { createTeamMatchInput } from '../match/tactics'

export function emptyMatchStats(): MatchStats {
  return {
    homePossession: 50,
    awayPossession: 50,
    homeShots: 0,
    awayShots: 0,
    homeShotsOnTarget: 0,
    awayShotsOnTarget: 0,
    homeFouls: 0,
    awayFouls: 0,
    homeYellowCards: 0,
    awayYellowCards: 0,
    homeRedCards: 0,
    awayRedCards: 0,
    homexG: 0,
    awayxG: 0,
  }
}

export function matchClubIds(match: Match): { homeClubId: string; awayClubId: string } {
  return {
    homeClubId: match.homeClubId ?? match.homeClub?.id ?? '',
    awayClubId: match.awayClubId ?? match.awayClub?.id ?? '',
  }
}

export function involvesClub(match: Match, clubId: string): boolean {
  const { homeClubId, awayClubId } = matchClubIds(match)
  return homeClubId === clubId || awayClubId === clubId
}

/** Scheduled matches of a club dated before the given date, earliest first. */
export function scheduledClubMatchesBefore(
  matches: Match[],
  clubId: string,
  before: string,
): Match[] {
  const limit = Date.parse(before)
  return matches
    .filter(
      (match) =>
        match.status === 'scheduled' &&
        Date.parse(match.date) < limit &&
        involvesClub(match, clubId),
    )
    .sort((a, b) => Date.parse(a.date) - Date.parse(b.date))
}

export interface LiveMatchContext {
  clubs?: Club[]
  competition?: Competition | undefined
  firstLeg?: Match | undefined
}

/** Turns a scheduled match of the managed club into the live match the manager will command. */
export function createLiveMatch(
  match: Match,
  players: Player[],
  playerClubId: string,
  savedTactics?: TacticalSetup | null,
  { clubs = [], competition, firstLeg }: LiveMatchContext = {},
): Match {
  const { homeClubId, awayClubId } = matchClubIds(match)
  const squadOf = (clubId: string) => players.filter((player) => player.clubId === clubId)
  const clubOf = (clubId: string) => clubs.find(({ id }) => id === clubId)
  const tacticsOf = (clubId: string) =>
    createTeamMatchInput(
      clubId,
      squadOf(clubId),
      match.competitionId,
      clubId === playerClubId
        ? savedTactics
        : planComputerTactics(clubId, squadOf(clubId), squadOf(playerClubId), clubOf(clubId)),
      foreignerRule(competition, clubOf(clubId)?.countryCode),
    ).tactics

  const pitchQuality = clubOf(homeClubId)?.stadium?.pitchQuality
  const before = extraTimeFrom(match, competition, firstLeg)
  const scheduledMatch = { ...match }
  delete scheduledMatch.result
  return {
    ...scheduledMatch,
    homeClubId,
    awayClubId,
    status: 'live',
    events: [],
    tactics: { home: tacticsOf(homeClubId), away: tacticsOf(awayClubId) },
    stats: emptyMatchStats(),
    ...(isBigMatch(match, competition) ? { isBigMatch: true } : {}),
    ...(pitchQuality !== undefined ? { pitchQuality } : {}),
    ...(before ? { extraTimeFrom: before } : {}),
  }
}
