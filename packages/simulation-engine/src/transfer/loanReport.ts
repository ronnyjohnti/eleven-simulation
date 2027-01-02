import type {
  Club,
  DetailedMatch,
  InboxMessage,
  LoanPerformance,
  LoanReport,
  LoanRole,
  LoanSpell,
  Player,
  SquadRole,
  TransferRecord,
} from '@eleven/shared-types'
import { isFriendly } from '../calendar/friendlies'
import { matchClubIds } from '../calendar/userMatch'
import { addActions } from '../match/defending'
import { usualRating } from '../match/form'
import { calculateAbility, getMainPosition } from '../match/strength'
import { estimatePotential } from '../scout/report'
import { clubRef, localized, playerRef } from '../utils/localized'
import { compareCareerDates, toCareerDateKey } from './dates'
import { SQUAD_GROUPS, squadGroupOf } from './squadGroups'

/** Fewer matches than this say little about how he played. */
const MIN_MATCHES_TO_JUDGE = 5
/**
 * How far from the usual rating of his role the average has to be: over a season, about one player
 * in ten is excellent and one in four is poor.
 */
const PERFORMANCES: { above: number; performance: LoanPerformance }[] = [
  { above: 0.3, performance: 'excellent' },
  { above: 0.15, performance: 'good' },
  { above: -0.2, performance: 'regular' },
]
/** Part of the matches of the club that he has to start, or at least play, for each role. */
const UNDISPUTED_STARTS = 0.75
const STARTER_STARTS = 0.5
const ROTATION_MATCHES = 0.35

/** The best of the squad by ability, who play whoever else there is. */
const KEY_PLAYERS = 5
/** Points of ability below the last starter that still dispute the place. */
const CONTENDER_MARGIN = 2
const PROSPECT_AGE = 22
const RIVALS_TO_NAME = 3

/** First day of the loan in progress, which one or more extensions may have made longer. */
export function loanStartOf(
  transfers: TransferRecord[],
  playerId: string,
  clubId: string,
): string | undefined {
  const moves = transfers
    .filter((record) => record.playerId === playerId)
    .sort((a, b) => compareCareerDates(a.date, b.date))
  let start: string | undefined
  for (const move of [...moves].reverse()) {
    if (move.type !== 'loan' || move.toClubId !== clubId) break
    start = toCareerDateKey(move.date)
  }
  return start
}

/** Adds up what the player did in the official matches of the club since the loan began. */
export function summarizeLoanSpell(
  playerId: string,
  clubId: string,
  matches: DetailedMatch[],
  startedAt?: string,
): LoanSpell {
  const spell: LoanSpell = {
    playerId,
    clubId,
    ...(startedAt ? { startedAt } : {}),
    clubMatches: 0,
    appearances: 0,
    starts: 0,
    minutes: 0,
    goals: 0,
    assists: 0,
    yellowCards: 0,
    redCards: 0,
    averageRating: null,
  }
  const ratings: number[] = []
  for (const match of matches) {
    const { homeClubId, awayClubId } = matchClubIds(match)
    if (match.status !== 'simulated' || isFriendly(match)) continue
    if (homeClubId !== clubId && awayClubId !== clubId) continue
    if (startedAt && compareCareerDates(match.date, startedAt) < 0) continue
    // Nobody knows who played in a match whose details were not kept
    const performances = match.playerPerformances ?? []
    if (performances.length === 0) continue
    spell.clubMatches++
    const own = performances.find((item) => item.playerId === playerId)
    if (!own || own.minutesPlayed <= 0) continue
    const cameOn = match.events.some(
      (event) => event.type === 'substitution' && event.playerId === playerId,
    )
    spell.appearances++
    if (!cameOn) spell.starts++
    spell.minutes += own.minutesPlayed
    spell.goals += own.goals
    spell.assists += own.assists ?? 0
    spell.yellowCards += own.yellowCards
    spell.redCards += own.redCards
    if (own.defending) spell.defending = addActions(spell.defending, own.defending)
    if (own.rating !== undefined) ratings.push(own.rating)
  }
  if (ratings.length > 0) {
    spell.averageRating = ratings.reduce((sum, rating) => sum + rating, 0) / ratings.length
  }
  return spell
}

function judgePerformance(spell: LoanSpell, player: Player): LoanPerformance {
  if (spell.appearances === 0) return 'unused'
  if (spell.appearances < MIN_MATCHES_TO_JUDGE || spell.averageRating === null) return 'tooFew'
  const above = spell.averageRating - usualRating(player)
  return PERFORMANCES.find((level) => above >= level.above)?.performance ?? 'poor'
}

function roleAtBorrower({ clubMatches, appearances, starts }: LoanSpell): LoanRole {
  if (clubMatches === 0) return 'noMatches'
  if (appearances === 0) return 'unused'
  if (starts / clubMatches >= UNDISPUTED_STARTS) return 'undisputed'
  if (starts / clubMatches >= STARTER_STARTS) return 'starter'
  return appearances / clubMatches >= ROTATION_MATCHES ? 'rotation' : 'backup'
}

/** Where he stands among the players of the squad that do the same job. */
function placeInSquad(player: Player, squad: Player[], judgingPotential: number) {
  const byAbility = [player, ...squad.filter(({ id }) => id !== player.id)]
    .map((item) => ({ player: item, ability: calculateAbility(item) }))
    .sort((a, b) => b.ability - a.ability || a.player.id.localeCompare(b.player.id))
  const isHim = (item: { player: Player }) => item.player.id === player.id
  const groupId = squadGroupOf(getMainPosition(player))
  const group = byAbility.filter((item) => squadGroupOf(getMainPosition(item.player)) === groupId)
  const { starters, wanted } = SQUAD_GROUPS[groupId]!
  const ability = calculateAbility(player)
  const index = group.findIndex(isHim)
  const lastStarter = group.filter((item) => !isHim(item))[starters - 1]?.ability ?? 0

  const role = (): SquadRole => {
    if (index < starters) return byAbility.findIndex(isHim) < KEY_PLAYERS ? 'key' : 'starter'
    if (ability >= lastStarter - CONTENDER_MARGIN) return 'contender'
    const [low, high] = estimatePotential(player, judgingPotential)
    if (player.age <= PROSPECT_AGE && (low + high) / 2 >= lastStarter) return 'prospect'
    return index < wanted ? 'backup' : 'surplus'
  }
  return {
    roleHere: role(),
    rank: index + 1,
    groupSize: group.length,
    rivals: group
      .filter((item) => !isHim(item))
      .slice(0, RIVALS_TO_NAME)
      .map((item) => playerRef(item.player)),
  }
}

export interface LoanReportInput {
  spell: LoanSpell
  /** The player already back in his club. */
  player: Player
  squad: Player[]
  /** From 0 to 100, how well the club sees what a player may become. */
  judgingPotential: number
  abilityAtStart?: number | undefined
}

export function createLoanReport(input: LoanReportInput): LoanReport {
  const { spell, player, squad, judgingPotential, abilityAtStart } = input
  return {
    ...spell,
    performance: judgePerformance(spell, player),
    roleThere: roleAtBorrower(spell),
    ...placeInSquad(player, squad, judgingPotential),
    ability: Math.round(calculateAbility(player)),
    ...(abilityAtStart === undefined ? {} : { abilityAtStart }),
  }
}

/** The message in which the analyst tells how the loan went and what to do with the player. */
export function describeLoanReport(
  report: LoanReport,
  { player, club, managedClubId, date }: {
    player: Player
    club: Pick<Club, 'id' | 'name'>
    managedClubId: string
    date: string
  },
): InboxMessage {
  return {
    id: `inbox_loan_report_${player.id}_${toCareerDateKey(date)}`,
    clubId: managedClubId,
    date,
    category: 'transfer',
    text: {
      title: localized('news.loanReport.title', { player: playerRef(player) }),
      subtitle: localized('news.loanReport.subtitle', { club: clubRef(club) }),
    },
    loanReport: report,
    read: false,
    actionRoute: `/game/player/${player.id}`,
  }
}
