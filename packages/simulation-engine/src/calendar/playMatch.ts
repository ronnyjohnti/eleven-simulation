import type { Club, Competition, Match, Player, TacticalSetup } from '@eleven/shared-types'
import { extraTimeFrom, withShootout } from '../competition/cupTie'
import { getDisciplineRules, getMatchSuspensions } from '../competition/discipline'
import { applyMatchConsequences } from '../match/consequences'
import { isBigMatch } from '../match/bigMatch'
import { planComputerTactics } from '../match/computerTactics'
import { foreignerRule } from '../match/foreigners'
import { simulateMatch } from '../match/simulator'
import { createTeamMatchInput } from '../match/tactics'
import { matchClubIds } from './userMatch'

/** Squads by club, which saves a search among every player of the world for each match. */
export function groupSquads(players: Iterable<Player>): Map<string, string[]> {
  const squads = new Map<string, string[]>()
  for (const { id, clubId } of players) {
    if (!clubId) continue
    const squad = squads.get(clubId)
    if (squad) squad.push(id)
    else squads.set(clubId, [id])
  }
  return squads
}

export interface MatchContext {
  playersById: Map<string, Player>
  squads: Map<string, string[]>
  competition: Competition | undefined
  clubsById?: Map<string, Club>
  firstLeg: Match | undefined
}

/** The report of a match only needs who played: whole squads in each one would fill the save. */
const forReport = (tactics: TacticalSetup): TacticalSetup => {
  const report: TacticalSetup = {
    ...tactics,
    lineup: tactics.lineup.map(({ playerId, player, position, slot }) => ({
      playerId: playerId ?? player?.id ?? '',
      position,
      ...(slot !== undefined ? { slot } : {}),
    })),
    substitutes: tactics.substitutes.map((item) => (typeof item === 'string' ? item : item.id)),
  }
  delete report.players
  // What it set out to do, and not how it ended up because of the score
  if (report.computerStyle) report.style = report.computerStyle
  delete report.computerStyle
  return report
}

/** Plays a match between two clubs of the computer, with what it leaves in their players. */
export function playComputerMatch(
  match: Match,
  { playersById, squads, competition, firstLeg, clubsById }: MatchContext,
): { match: Match; players: Player[] } {
  const { homeClubId, awayClubId } = matchClubIds(match)
  const rosterOf = (clubId: string) =>
    (squads.get(clubId) ?? []).flatMap((id) => playersById.get(id) ?? [])
  const homeRoster = rosterOf(homeClubId)
  const awayRoster = rosterOf(awayClubId)
  const roster = [...homeRoster, ...awayRoster]

  const computerTeam = (clubId: string, own: Player[], opponents: Player[]) =>
    createTeamMatchInput(
      clubId,
      own,
      match.competitionId,
      planComputerTactics(clubId, own, opponents, clubsById?.get(clubId)),
      foreignerRule(competition, clubsById?.get(clubId)?.countryCode),
    )
  const result = simulateMatch(
    computerTeam(homeClubId, homeRoster, awayRoster),
    computerTeam(awayClubId, awayRoster, homeRoster),
    match.seed,
    isBigMatch(match, competition),
    extraTimeFrom(match, competition, firstLeg),
    clubsById?.get(homeClubId)?.stadium?.pitchQuality,
  )
  const played: Match = {
    ...match,
    homeClubId,
    awayClubId,
    status: 'simulated',
    ...result,
    tactics: { home: forReport(result.tactics.home), away: forReport(result.tactics.away) },
    suspensions: getMatchSuspensions(
      { ...match, events: result.events },
      result.playerPerformances,
      roster,
      getDisciplineRules(match.competitionId, competition),
    ),
  }
  delete played.liveState
  const seasonId = competition?.seasonId ?? new Date(match.date).getUTCFullYear().toString()
  return {
    match: competition?.type === 'cup' ? withShootout(played, firstLeg, roster) : played,
    players: applyMatchConsequences(match, result, roster, seasonId, competition),
  }
}
