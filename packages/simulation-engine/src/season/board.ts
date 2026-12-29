import type {
  LocalizedParam,
  BoardState,
  Club,
  Competition,
  InboxMessage,
  ManagerDismissal,
  ManagerStatus,
  Save,
} from '@eleven/shared-types'
import { leagueOfClub } from '../finance/economy'
import { evaluateBoardConfidence } from '../finance/clubManagement'
import { addCareerDays, hashSeed, toCareerDateKey } from '../transfer/dates'
import { clubRef, localized } from '../utils/localized'
import { SeededRandom } from '../utils/rng'
import { generateManagerJobOffers } from './careerOffers'

export const STARTING_CONFIDENCE = 70
/** Before this many matches the table says nothing. */
const MATCHES_TO_JUDGE = 5
const MATCHES_TO_DISMISS = 10
const WEEKLY_WEIGHT = 0.15
const WARNING = 40
const CRITICAL = 30
const WEEKS_OF_ULTIMATUM = 4

/** Each week with the money below zero costs this much of the trust, up to a limit. */
const DEBT_WEEK_COST = 4
const MAX_DEBT_COST = 55
/** A debt of this many weeks of wages, or more, costs all of it; a small one, less. */
const SERIOUS_DEBT_WEEKS = 12
const SMALL_DEBT_SHARE = 0.4
const WEEKS_IN_DEBT_TO_DISMISS = 12
/** From this week in the red on, the wages are late and the squad notices. */
export const WEEKS_TO_LATE_WAGES = 4

const OFFER_DAYS = 28
const WEEKLY_OFFER_CHANCE = 0.04
const CONFIDENCE_THAT_ATTRACTS = 80

export interface ManagerContext {
  saveId: string
  date: string
  careerMode: Save['careerMode']
  managedClubId: string
  clubs: Club[]
  competitions: Competition[]
  status: ManagerStatus
}

export interface ManagerUpdate {
  status: ManagerStatus
  messages: InboxMessage[]
}

const clamp = (value: number, min = 0, max = 100) => Math.min(max, Math.max(min, value))

export function boardOf(status: ManagerStatus, clubId: string): BoardState {
  return status.board?.clubId === clubId
    ? status.board
    : { clubId, confidence: STARTING_CONFIDENCE, weeksCritical: 0, weeksInDebt: 0 }
}

/** What the manager says in public also reaches the board. */
export function withBoardOpinion(
  status: ManagerStatus,
  clubId: string,
  delta: number,
): ManagerStatus {
  const board = boardOf(status, clubId)
  return { ...status, board: { ...board, confidence: clamp(board.confidence + delta) } }
}

export const managerReputationOf = (status: ManagerStatus, club: Club | undefined): number =>
  status.reputation ?? club?.reputation ?? 50

const note = (
  context: ManagerContext,
  key: string,
  params: Record<string, LocalizedParam> = {},
  actionRoute = '/game/finances',
): InboxMessage => ({
  id: `inbox_${key}_${context.managedClubId}_${toCareerDateKey(context.date)}`,
  clubId: context.managedClubId,
  date: context.date,
  category: 'board',
  text: {
    title: localized(`news.${key}.title`, params),
    subtitle: localized(`news.${key}.subtitle`, params),
    body: localized(`news.${key}.body`, params),
  },
  read: false,
  actionRoute,
})

/** Clubs that play a league, the only ones a manager can be in charge of. */
function hiringClubs({ clubs, competitions }: ManagerContext): Club[] {
  return clubs.filter((club) => leagueOfClub(club, competitions))
}

function withOffers(
  context: ManagerContext,
  status: ManagerStatus,
  count: number,
  kind: 'better' | 'any',
): ManagerStatus {
  const club = context.clubs.find(({ id }) => id === context.managedClubId)
  const offers = generateManagerJobOffers({
    currentClub: club,
    managerReputation: managerReputationOf(status, club),
    clubs: hiringClubs(context),
    seed: hashSeed(`${context.saveId}:${toCareerDateKey(context.date)}:jobs`),
    count,
    kind,
  })
  if (offers.length === 0) return status
  const until = addCareerDays(toCareerDateKey(context.date), OFFER_DAYS)
  return { ...status, jobOffers: { offers, until } }
}

const REPUTATION_LOST_WITH_THE_JOB = 6

function dismiss(
  context: ManagerContext,
  status: ManagerStatus,
  reason: ManagerDismissal['reason'],
): ManagerUpdate {
  const club = context.clubs.find(({ id }) => id === context.managedClubId)
  const dismissed: ManagerStatus = {
    ...status,
    reputation: clamp(managerReputationOf(status, club) - REPUTATION_LOST_WITH_THE_JOB, 20, 99),
    dismissal: { clubId: context.managedClubId, date: context.date, reason },
  }
  return {
    status: withOffers(context, dismissed, 3, 'any'),
    messages: [
      note(context, `dismissed_${reason}`, { club: club ? clubRef(club) : '' }, '/game/history?tab=jobs'),
    ],
  }
}

/** A week in the job: how the board sees the table and the money, and who calls. */
export function reviewManagerWeek(context: ManagerContext): ManagerUpdate {
  const { date, managedClubId } = context
  const club = context.clubs.find(({ id }) => id === managedClubId)
  if (!club || context.status.dismissal) return { status: context.status, messages: [] }

  const league = leagueOfClub(club, context.competitions)
  const table = league?.standings ?? []
  const index = table.findIndex(({ clubId }) => clubId === managedClubId)
  const played = table[index]?.played ?? 0
  const before = boardOf(context.status, managedClubId)

  // The coach has no say in the money
  const weeksInDebt =
    context.careerMode !== 'coach' && club.finances.balance < 0 ? before.weeksInDebt + 1 : 0
  const byTable =
    league && played >= MATCHES_TO_JUDGE
      ? evaluateBoardConfidence(club, index + 1, league.clubIds.length).confidence
      : STARTING_CONFIDENCE
  const seriousDebt = Math.max(1, club.finances.weeklyWage * SERIOUS_DEBT_WEEKS)
  const debtShare = Math.min(1, Math.max(SMALL_DEBT_SHARE, -club.finances.balance / seriousDebt))
  const debtCost = Math.min(MAX_DEBT_COST, weeksInDebt * DEBT_WEEK_COST) * debtShare
  const goal = clamp(byTable - debtCost)
  const confidence = before.confidence + (goal - before.confidence) * WEEKLY_WEIGHT
  const weeksCritical = confidence < CRITICAL ? before.weeksCritical + 1 : 0
  const board: BoardState = { clubId: managedClubId, confidence, weeksCritical, weeksInDebt }

  const status: ManagerStatus = {
    ...context.status,
    reputation: managerReputationOf(context.status, club),
    board,
  }
  const offers = status.jobOffers
  if (offers && offers.until < toCareerDateKey(date)) delete status.jobOffers

  if (weeksCritical >= WEEKS_OF_ULTIMATUM) {
    if (weeksInDebt >= WEEKS_IN_DEBT_TO_DISMISS) return dismiss(context, status, 'money')
    if (played >= MATCHES_TO_DISMISS) return dismiss(context, status, 'results')
  }

  const messages: InboxMessage[] = []
  if (weeksCritical === 1) {
    messages.push(note(context, 'boardUltimatum', { weeks: WEEKS_OF_ULTIMATUM }))
  } else if (confidence < WARNING && before.confidence >= WARNING) {
    messages.push(note(context, 'boardWarning'))
  }
  if (weeksInDebt === 1) messages.push(note(context, 'inDebt', { weeks: WEEKS_TO_LATE_WAGES }))
  if (weeksInDebt === WEEKS_TO_LATE_WAGES) messages.push(note(context, 'lateWages'))

  if (confidence < CONFIDENCE_THAT_ATTRACTS || status.jobOffers || played < MATCHES_TO_DISMISS) {
    return { status, messages }
  }
  const roll = new SeededRandom(hashSeed(`${context.saveId}:${date}:call`)).next()
  if (roll >= WEEKLY_OFFER_CHANCE) return { status, messages }
  return announceOffers(context, withOffers(context, status, 1, 'better'), messages)
}

function announceOffers(
  context: ManagerContext,
  status: ManagerStatus,
  messages: InboxMessage[],
): ManagerUpdate {
  const count = status.jobOffers?.offers.length ?? 0
  return {
    status,
    messages:
      count > 0
        ? [...messages, note(context, 'jobOffers', { count }, '/game/history?tab=jobs')]
        : messages,
  }
}

const MISSED_COST = 10
const MISSED_BY_THE_TABLE = 25
const REACHED_BONUS = 10
const CONFIDENCE_TO_STAY = 25
const CONFIDENCE_TO_STAY_RELEGATED = 50

/** The end of the season: the goal was reached or not, and that is what other clubs look at. */
export function reviewManagerSeason(
  context: ManagerContext,
  season: { position: number; total: number; isPromoted: boolean; isRelegated: boolean },
): ManagerUpdate {
  const club = context.clubs.find(({ id }) => id === context.managedClubId)
  if (!club || context.status.dismissal) return { status: context.status, messages: [] }
  const { position, total, isPromoted, isRelegated } = season
  const before = boardOf(context.status, context.managedClubId)
  const { targetMaxPosition } = evaluateBoardConfidence(club, position, total)
  const missedBy = Math.max(0, position - targetMaxPosition) / Math.max(1, total)
  const reached = missedBy === 0 && !isRelegated
  const isChampion = position === 1

  const confidence = isChampion || isPromoted
    ? 100
    : clamp(
        before.confidence +
          (reached ? REACHED_BONUS : -(MISSED_COST + missedBy * MISSED_BY_THE_TABLE)),
      )
  const reputation = clamp(
    managerReputationOf(context.status, club) +
      Math.max(-5, Math.min(5, ((targetMaxPosition - position) / Math.max(1, total)) * 8)) +
      (isChampion ? 4 : 0) +
      (isPromoted ? 2 : 0) -
      (isRelegated ? 3 : 0),
    20,
    99,
  )
  const status: ManagerStatus = {
    ...context.status,
    reputation: Math.round(reputation * 10) / 10,
    // The new season begins closer to a fresh start
    board: {
      clubId: context.managedClubId,
      confidence: (confidence + STARTING_CONFIDENCE) / 2,
      weeksCritical: 0,
      weeksInDebt: before.weeksInDebt,
    },
  }
  delete status.jobOffers
  if (confidence < (isRelegated ? CONFIDENCE_TO_STAY_RELEGATED : CONFIDENCE_TO_STAY)) {
    return dismiss(context, status, 'season')
  }
  if (!reached) return { status, messages: [note(context, 'goalMissed')] }
  const messages = [note(context, 'goalReached')]
  const count = isChampion || isPromoted ? 3 : targetMaxPosition - position >= 3 ? 2 : 1
  return announceOffers(context, withOffers(context, status, count, 'better'), messages)
}
