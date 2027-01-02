import {
  LocalizedError,
  WEEKS_TO_LATE_WAGES,
  advanceDateByDaysUtc,
  compareCareerDates,
  competitionsToRenew,
  createLiveMatch,
  currentSeasonCompetitions,
  localized,
  matchesByCompetition,
  offersForClub,
  planSeasonRollover,
  planWeek,
  pressTopicOf,
  reviewManagerWeek,
  scheduledClubMatchesBefore,
  transferWindowOfClubs,
  type WeekSnapshot,
} from '@eleven/simulation-engine'
import type { Competition, ManagerStatus, Match, Save, SeasonSnapshot } from '@eleven/shared-types'
import type { SaveDatabase } from '@/db/saveDatabase'
import { compareMessages, stampArrival } from '@/utils/inboxOrder'
import { getCurrentMatches, putMatches, putPlayersWithoutOldSeasons } from './match-storage'
import { readEndingLoans } from './loan-spells'
import { getSavedTactics } from './saved-tactics'

const RECENT_PRESS_TOPICS = 4

export interface WeekOutcome {
  /** Match that the manager has to command now. */
  matchId?: string
  /** New date of the career; nothing when the week did not pass. */
  nextDate?: string
  /** Season of the manager's league that ended, which he sees before the next one begins. */
  season?: SeasonSnapshot
  /** The time does not pass before the manager answers these offers, whose last day is today. */
  offersToAnswer?: string[]
  /** How the manager stands now; with a dismissal, the week does not pass. */
  manager?: ManagerStatus
}

/**
 * Takes the career one step ahead: to a match still to be played in the week, to the end of the
 * season or to the next week. It only touches the database, so it can run outside the screen.
 */
export async function advanceCareer(
  db: SaveDatabase,
  save: Save,
  olderSetup: string | null,
): Promise<WeekOutcome> {
  let world = readWorld(db, save)
  // The steps below may end without it; who does wait for it gets the error
  world.catch(() => {})
  let competitions = await db.competitions.toArray()
  let matches = await getCurrentMatches(db, competitions)
  if (matches.some((match) => match.status === 'live')) {
    throw new LocalizedError(localized('errors.matchInProgress'))
  }

  // Another club match from the week already simulated: play it before moving to the next week
  const [pending] = scheduledClubMatchesBefore(matches, save.playerClubId, save.currentDate)
  if (pending) return startPendingMatch(db, save, pending, olderSetup)

  const renewed = competitionsToRenew(
    currentSeasonCompetitions(competitions),
    matchesByCompetition(matches),
    save.currentDate,
  )
  if (renewed.length > 0) {
    // The manager stops to see how the season ended before the new one begins
    const season = await renewSeasons(db, save, competitions)
    if (season) return season
    competitions = await db.competitions.toArray()
    matches = await getCurrentMatches(db, competitions)
    world = readWorld(db, save)
  }
  return playWeek(db, save, { ...(await world), competitions, matches }, olderSetup)
}

/**
 * The luck of a match is drawn when it begins, and saved with it: until then nothing is decided,
 * and a match left halfway goes on being the same.
 */
function withFreshSeed(match: Match): Match {
  if (match.status !== 'scheduled') return match
  const [seed = match.seed] = crypto.getRandomValues(new Uint32Array(1))
  return { ...match, seed }
}

async function startPendingMatch(
  db: SaveDatabase,
  save: Save,
  match: Match,
  olderSetup: string | null,
): Promise<WeekOutcome> {
  const players = await db.players
    .where('clubId')
    .anyOf([match.homeClubId, match.awayClubId])
    .toArray()
  const savedTactics = await getSavedTactics(
    db,
    save.playerClubId,
    players.filter((player) => player.clubId === save.playerClubId),
    olderSetup,
  )
  const [clubs, competition, firstLeg] = await Promise.all([
    db.clubs.where('id').anyOf([match.homeClubId, match.awayClubId]).toArray(),
    db.competitions.get(match.competitionId),
    match.firstLegId ? db.matches.get(match.firstLegId) : undefined,
  ])
  await db.matches.put(
    createLiveMatch(withFreshSeed(match), players, save.playerClubId, savedTactics, {
      clubs,
      competition,
      firstLeg,
    }),
  )
  return { matchId: match.id }
}

/** All that a week looks at, besides the competitions and their matches. */
async function readWorld(db: SaveDatabase, { playerClubId }: Save) {
  const [clubs, players, offers, obligations, trainingPlan, staff, inbox] = await Promise.all([
    db.clubs.toArray(),
    db.players.toArray(),
    db.transfer_offers.toArray(),
    db.transfer_obligations.toArray(),
    db.training_plans.get(playerClubId),
    db.staff.where('clubId').equals(playerClubId).toArray(),
    db.inbox_messages.where('clubId').equals(playerClubId).toArray(),
  ])
  return { clubs, players, offers, obligations, trainingPlan, staff, inbox }
}

type World = Awaited<ReturnType<typeof readWorld>> & {
  competitions: Competition[]
  matches: Match[]
}

async function playWeek(
  db: SaveDatabase,
  save: Save,
  world: World,
  olderSetup: string | null,
): Promise<WeekOutcome> {
  const { trainingPlan } = world
  const nextDate = advanceDateByDaysUtc(save.currentDate, 7)
  const clubs = new Map(world.clubs.map((club) => [club.id, club]))
  const [windowToday, windowAfter] = [save.currentDate, nextDate].map((date) =>
    transferWindowOfClubs(world.competitions, date),
  )
  const offersToAnswer = offersForClub(world.offers, world.players, save.playerClubId).filter(
    ({ responseDeadline, fromClubId }) => {
      const buyer = clubs.get(fromClubId)
      // Who can no longer register the player has nothing to wait for: the week withdraws the offer
      if (buyer && !windowToday!(buyer).isOpen) return false
      return (
        (responseDeadline && compareCareerDates(nextDate, responseDeadline) > 0) ||
        (buyer && !windowAfter!(buyer).isOpen)
      )
    },
  )
  if (offersToAnswer.length > 0) return { offersToAnswer: offersToAnswer.map(({ id }) => id) }
  const review = reviewManagerWeek({
    saveId: save.id,
    date: save.currentDate,
    careerMode: save.careerMode,
    managedClubId: save.playerClubId,
    clubs: world.clubs,
    competitions: world.competitions,
    status: save.manager ?? {},
  })
  if (review.status.dismissal) {
    await db.inbox_messages.bulkPut(stampArrival(review.messages))
    return { manager: review.status }
  }
  const savedTactics = await getSavedTactics(
    db,
    save.playerClubId,
    world.players.filter((player) => player.clubId === save.playerClubId),
    olderSetup,
  )

  const snapshot: WeekSnapshot = {
    saveId: save.id,
    playerClubId: save.playerClubId,
    currentDate: save.currentDate,
    careerMode: save.careerMode,
    matches: world.matches.map(withFreshSeed),
    competitions: world.competitions,
    clubs: world.clubs,
    players: world.players,
    staff: world.staff,
    savedTactics,
    ...(save.companies ? { companies: save.companies } : {}),
    transferOffers: world.offers,
    transferObligations: world.obligations,
    areWagesLate: (review.status.board?.weeksInDebt ?? 0) >= WEEKS_TO_LATE_WAGES,
    loanSpells: await readEndingLoans(db, world.players, save.playerClubId, nextDate),
    recentPressTopics: world.inbox
      .sort(compareMessages)
      .flatMap((message) => pressTopicOf(message) ?? [])
      .slice(0, RECENT_PRESS_TOPICS),
    ...(trainingPlan
      ? {
          trainingPlan: {
            focus: trainingPlan.focus,
            ...(trainingPlan.intensity !== undefined ? { intensity: trainingPlan.intensity } : {}),
            clubId: save.playerClubId,
            weekId: 'recurring',
            ...(trainingPlan.sessions ? { sessions: trainingPlan.sessions } : {}),
          },
        }
      : {}),
  }

  // Pure functional core: plan all consequences
  const patch = planWeek(snapshot)

  // Commit entire patch in ONE atomic Dexie transaction
  await db.transaction(
    'rw',
    [
      db.matches,
      db.match_reports,
      db.competitions,
      db.players,
      db.clubs,
      db.transfer_offers,
      db.transfer_obligations,
      db.transfers,
      db.staff,
      db.inbox_messages,
    ],
    async () => {
      await db.staff.bulkDelete(patch.leavingStaffIds)
      await putMatches(db, [
        ...patch.completedMatches,
        ...patch.newMatches,
        ...(patch.liveMatch ? [patch.liveMatch] : []),
      ])
      if (patch.updatedPlayers.length > 0) {
        await db.players.bulkPut(patch.updatedPlayers)
      }
      if (patch.updatedClubs.length > 0) {
        await db.clubs.bulkPut(patch.updatedClubs)
      }
      if (patch.updatedCompetitions.length > 0) {
        await db.competitions.bulkPut(patch.updatedCompetitions)
      }
      if (patch.transferOffersToPut.length > 0) {
        await db.transfer_offers.bulkPut(patch.transferOffersToPut)
      }
      if (patch.transferObligationsToPut.length > 0) {
        await db.transfer_obligations.bulkPut(patch.transferObligationsToPut)
      }
      if (patch.transfersToPut.length > 0) {
        await db.transfers.bulkPut(patch.transfersToPut)
      }
      const messages = [...review.messages, ...patch.inboxMessages]
      if (messages.length > 0) await db.inbox_messages.bulkPut(stampArrival(messages))
    },
  )

  return {
    nextDate: patch.nextDate,
    manager: review.status,
    ...(patch.userMatchId ? { matchId: patch.userMatchId } : {}),
  }
}

/** Begins the next season of every competition whose day has come. */
async function renewSeasons(
  db: SaveDatabase,
  save: Save,
  competitions: Competition[],
): Promise<Pick<WeekOutcome, 'season' | 'manager'> | undefined> {
  const [clubs, players, matches, youthPlayers] = await Promise.all([
    db.clubs.toArray(),
    db.players.toArray(),
    db.matches.toArray(),
    db.youth_players.where('clubId').equals(save.playerClubId).toArray(),
  ])
  const patch = planSeasonRollover({
    saveId: save.id,
    playerClubId: save.playerClubId,
    currentDate: save.currentDate,
    careerMode: save.careerMode,
    competitions,
    clubs,
    players,
    matches,
    youthPlayers,
    ...(save.manager ? { manager: save.manager } : {}),
  })
  if (!patch) return undefined

  // Single atomic transaction for next season rollover
  await db.transaction(
    'rw',
    [
      db.players,
      db.clubs,
      db.competitions,
      db.matches,
      db.match_reports,
      db.player_archives,
      db.youth_players,
      db.transfer_offers,
      db.inbox_messages,
    ],
    async () => {
      await putPlayersWithoutOldSeasons(db, patch.rolledPlayers)
      if (patch.updatedClubs.length > 0) {
        await db.clubs.bulkPut(patch.updatedClubs)
      }
      await db.competitions.bulkPut(patch.nextCompetitions)
      await putMatches(db, patch.nextMatches)
      await db.youth_players.bulkDelete(patch.leavingYouthIds)
      await db.youth_players.bulkPut(patch.youthPlayers)
      // Nobody negotiates a player who stopped playing
      const retiredIds = new Set(patch.retiredIds)
      await db.transfer_offers
        .where('status')
        .anyOf('pending', 'countered')
        .filter((offer) => retiredIds.has(offer.playerId))
        .modify({
          status: 'rejected',
          responseText: localized('transfers.reasons.retired'),
        })
      if (patch.seasonInbox.length > 0) {
        await db.inbox_messages.bulkPut(stampArrival(patch.seasonInbox))
      }
    },
  )
  return (
    patch.seasonSnapshot && {
      season: patch.seasonSnapshot,
      ...(patch.manager ? { manager: patch.manager } : {}),
    }
  )
}
