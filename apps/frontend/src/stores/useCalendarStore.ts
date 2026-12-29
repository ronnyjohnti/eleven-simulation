import { defineStore } from 'pinia'
import { computed, ref, shallowRef } from 'vue'
import {
  advanceDateByDaysUtc,
  applyMatchConsequences,
  calculateStandings,
  cupPhaseText,
  getDisciplineRules,
  getMatchSuspensions,
  clubRef,
  competitionRef,
  localized,
  playerRef,
  LocalizedError,
  settleCup,
  editionsOf,
  isFriendly,
  matchesByCompetition,
  progressCup,
  scheduledClubMatchesBefore,
  withShootout,
  type SimulationResult,
} from '@eleven/simulation-engine'
import type {
  Club,
  Competition,
  InboxMessage,
  LocalizedText,
  Match,
} from '@eleven/shared-types'
import { useActiveDb } from '@/composables/useActiveDb'
import { useSaveStore } from './useSaveStore'
import savesRepo from '@/db/applicationRepos/savesRepo'
import { getCurrentMatches, putMatches } from '@/services/match-storage'
import { runWeek } from '@/services/week-runner'
import { stampArrival } from '@/utils/inboxOrder'
import { GAME_ROUTES } from '@/router/routes'

const WEEK_MS = 7 * 24 * 60 * 60 * 1000
const FAR_AWAY = '9999-12-31'
/** Longer than any break between seasons. */
const MAX_WEEKS_AT_ONCE = 30
const GOOD_OFFER_RATIO = 1.2

function matchSubtitle(match: Match, competition: Competition | undefined): LocalizedText {
  if (isFriendly(match)) return localized('news.match.friendly')
  const name = competition ? competitionRef(competition) : '—'
  if (competition?.type !== 'cup') {
    return localized('news.match.subtitle', { competition: name, round: match.round })
  }
  const params = { competition: name, phase: cupPhaseText(competition, match.round, match.matchday) }
  const penalties = match.result?.penalties
  return penalties
    ? localized('news.match.cupPenalties', {
        ...params,
        home: penalties.home,
        away: penalties.away,
      })
    : localized('news.match.cupSubtitle', params)
}

export const useCalendarStore = defineStore('calendar', () => {
  const saveStore = useSaveStore()
  const { activeDb } = useActiveDb()
  const currentDate = computed(() => saveStore.currentSave?.currentDate || new Date().toISOString())
  const upcomingMatches = shallowRef<Match[]>([])
  const isAdvancing = ref(false)
  /** Several weeks are passing in a row. */
  const isSkipping = ref(false)
  let isStopRequested = false
  /** Offers in their last day: the time only passes after the manager answers them. */
  const offersToAnswer = ref<string[]>([])

  /** Club matches still to be played this week, after the first one was commanded. */
  const pendingWeekMatches = computed(() => {
    const save = saveStore.currentSave
    if (!save) return []
    return scheduledClubMatchesBefore(upcomingMatches.value, save.playerClubId, save.currentDate)
  })

  /** True when the club plays twice or more in the coming week (or still has a match left from this one). */
  const hasDoubleMatchWeek = computed(() => {
    const save = saveStore.currentSave
    if (!save) return false
    if (pendingWeekMatches.value.length > 0) return true
    const weekEnd = advanceDateByDaysUtc(save.currentDate, 7)
    return scheduledClubMatchesBefore(upcomingMatches.value, save.playerClubId, weekEnd).length > 1
  })

  async function loadMatches(): Promise<void> {
    if (!activeDb.value) return
    const matches = await activeDb.value.matches
      .where('status')
      .anyOf('scheduled', 'live')
      .toArray()
    upcomingMatches.value = matches.sort((a, b) => Date.parse(a.date) - Date.parse(b.date))
  }

  async function completeLiveMatch(matchId: string, result: SimulationResult): Promise<void> {
    const db = activeDb.value
    if (!db) throw new Error('No active save is available')
    const match = await db.matches.get(matchId)
    if (!match || match.status !== 'live') throw new Error('The live match could not be found')

    const homeClubId = match.homeClubId ?? match.homeClub?.id ?? ''
    const awayClubId = match.awayClubId ?? match.awayClub?.id ?? ''
    const matchPlayers = await db.players
      .where('clubId')
      .anyOf([homeClubId, awayClubId])
      .toArray()
    const competition = await db.competitions.get(match.competitionId)
    const seasonId = competition?.seasonId ?? new Date(match.date).getUTCFullYear().toString()

    const updatedPlayers = applyMatchConsequences(
      match,
      result,
      matchPlayers,
      seasonId,
      competition,
    )
    const playedMatch: Match = {
      ...match,
      homeClubId,
      awayClubId,
      status: 'simulated',
      ...result,
      suspensions: getMatchSuspensions(
        { ...match, events: result.events },
        result.playerPerformances,
        matchPlayers,
        getDisciplineRules(match.competitionId, competition),
      ),
    }
    delete playedMatch.liveState
    const firstLeg = match.firstLegId ? await db.matches.get(match.firstLegId) : undefined
    const completedMatch =
      competition?.type === 'cup' ? withShootout(playedMatch, firstLeg, matchPlayers) : playedMatch

    const allClubs = await db.clubs.toArray()
    const clubsById = new Map(allClubs.map((c) => [c.id, c]))
    const playerClubId = saveStore.currentSave?.playerClubId
    const inboxItems: InboxMessage[] = []
    // The match is played after the other messages of the week arrived, dated the end of the week
    const receivedDate = saveStore.currentSave?.currentDate ?? match.date

    if (playerClubId && (homeClubId === playerClubId || awayClubId === playerClubId)) {
      const shortRef = (id: string) =>
        clubRef({ id, name: clubsById.get(id)?.shortName ?? id })
      inboxItems.push({
        id: `inbox_match_${match.id}`,
        clubId: playerClubId,
        date: receivedDate,
        category: 'match',
        text: {
          title: localized('news.match.title', {
            home: shortRef(homeClubId),
            away: shortRef(awayClubId),
            homeGoals: result.result.homeGoals,
            awayGoals: result.result.awayGoals,
          }),
          subtitle: matchSubtitle(completedMatch, competition),
        },
        read: false,
        actionRoute: GAME_ROUTES.COMPETITIONS,
      })
      // Only who was hurt now, not everyone still recovering
      const injuredBefore = new Map(
        matchPlayers.map((p) => [p.id, p.injuryMatchesRemaining ?? 0]),
      )
      const injured = updatedPlayers.filter(
        (p) =>
          p.clubId === playerClubId &&
          (p.injuryMatchesRemaining ?? 0) > (injuredBefore.get(p.id) ?? 0),
      )
      for (const p of injured) {
        inboxItems.push({
          id: `inbox_dm_${match.id}_${p.id}`,
          clubId: playerClubId,
          date: receivedDate,
          category: 'medical',
          text: {
            title: localized('news.injury.title', { player: playerRef(p) }),
            subtitle: localized('news.injury.subtitle', { count: p.injuryMatchesRemaining ?? 0 }),
          },
          read: false,
          actionRoute: GAME_ROUTES.SQUAD,
        })
      }
    }

    // Precalculate cup progression if this was a cup match
    let updatedCompetition = competition ? { ...competition } : undefined
    const extraCupMatches: Match[] = []
    let paidClubs: Club[] = []
    if (saveStore.currentSave && competition?.type === 'cup' && !competition.championId) {
      const allCupMatches = await db.matches.where('competitionId').equals(competition.id).toArray()
      const currentCupMatches = [
        ...allCupMatches.filter((m) => m.id !== completedMatch.id),
        completedMatch,
      ]

      const otherCups = await db.competitions.where('type').equals('cup').toArray()
      const otherMatches = matchesByCompetition(await getCurrentMatches(db, otherCups))
      const progress = progressCup({
        saveId: saveStore.currentSave.id,
        playerClubId: saveStore.currentSave.playerClubId,
        date: saveStore.currentSave.currentDate,
        cup: competition,
        matches: currentCupMatches,
        clubs: allClubs,
        findCup: (id) => {
          const [cup] = editionsOf(otherCups, id)
          return cup && { cup, matches: otherMatches.get(cup.id) ?? [] }
        },
      })
      if (progress) {
        updatedCompetition = progress.cup
        extraCupMatches.push(...progress.updatedMatches, ...progress.newMatches)
        paidClubs = settleCup(allClubs, progress, receivedDate)
        if (progress.message) inboxItems.push(progress.message)
      }
    } else if (competition?.type === 'league') {
      const allLeagueMatches = await db.matches
        .where('competitionId')
        .equals(match.competitionId)
        .toArray()
      const currentLeagueMatches = [
        ...allLeagueMatches.filter((m) => m.id !== completedMatch.id),
        completedMatch,
      ]
      updatedCompetition = {
        ...competition,
        standings: calculateStandings(
          currentLeagueMatches,
          competition.clubIds,
          competition.rules.pointsForWin,
        ),
      }
    }

    // Commit everything in a single atomic Dexie transaction
    await db.transaction(
      'rw',
      [db.matches, db.match_reports, db.competitions, db.players, db.clubs, db.inbox_messages],
      async () => {
        await putMatches(db, [completedMatch])
        await putMatches(db, extraCupMatches)
        await db.players.bulkPut(updatedPlayers)
        if (paidClubs.length > 0) await db.clubs.bulkPut(paidClubs)
        if (updatedCompetition) {
          await db.competitions.put(updatedCompetition)
        }
        if (inboxItems.length > 0 && db.inbox_messages) {
          await db.inbox_messages.bulkPut(stampArrival(inboxItems))
        }
      },
    )

    await refreshPlayerClub()
    await loadMatches()
  }

  /** The club on screen follows what the week, the match or the season changed in it. */
  async function refreshPlayerClub(): Promise<void> {
    const clubId = saveStore.currentSave?.playerClubId
    const club = clubId ? await activeDb.value?.clubs.get(clubId) : undefined
    if (club) saveStore.playerClub = club
  }

  async function advanceWeek(): Promise<string | null> {
    const save = saveStore.currentSave
    const db = activeDb.value
    if (!save || !db) throw new Error('No active save is available')
    if (isAdvancing.value) return null
    if (save.manager?.dismissal) throw new LocalizedError(localized('errors.withoutClub'))

    isAdvancing.value = true
    try {
      const { matchId, nextDate, season, manager, offersToAnswer: expiring } = await runWeek(db, save)
      offersToAnswer.value = expiring ?? []
      if (nextDate || season || manager) {
        const currentDate = nextDate ?? save.currentDate
        const seasons = season ? [...save.seasons, season] : undefined
        await savesRepo.update(save.id, {
          currentDate,
          updatedAt: new Date().toISOString(),
          ...(seasons ? { seasons } : {}),
          ...(manager ? { manager } : {}),
        })
        await Promise.all([refreshPlayerClub(), loadMatches()])
        // Last, since the screens load again when the date changes
        saveStore.updateCurrentSaveDate(currentDate, seasons, manager)
      } else {
        await loadMatches()
      }
      return matchId ?? null
    } finally {
      isAdvancing.value = false
    }
  }

  /** Weeks until the one in which the club plays; null while no match is scheduled. */
  const weeksToNextMatch = computed(() => {
    const save = saveStore.currentSave
    if (!save) return null
    const [next] = scheduledClubMatchesBefore(upcomingMatches.value, save.playerClubId, FAR_AWAY)
    if (!next) return null
    return Math.floor((Date.parse(next.date) - Date.parse(save.currentDate)) / WEEK_MS)
  })
  const isMatchFarAway = computed(() => weeksToNextMatch.value === null || weeksToNextMatch.value > 0)

  /**
   * Offers worth stopping for: the ones for players on the market and the ones well above the
   * value. The others come almost every week.
   */
  async function offersWorthStopping(): Promise<Set<string>> {
    const db = activeDb.value
    const clubId = saveStore.currentSave?.playerClubId
    if (!db || !clubId) return new Set()
    const pending = (await db.transfer_offers.where('status').equals('pending').toArray()).filter(
      (offer) => offer.toClubId === clubId,
    )
    const players = await db.players.bulkGet(pending.map(({ playerId }) => playerId))
    return new Set(
      pending
        .filter(({ fee }, index) => {
          const player = players[index]
          return (
            player && (Boolean(player.listedFor?.length) || fee >= player.value * GOOD_OFFER_RATIO)
          )
        })
        .map(({ id }) => id),
    )
  }

  /**
   * Passes the weeks without matches, one by one, until there is one to play. It stops before if the
   * season ends, the manager is dismissed, a good offer arrives or he asks for it.
   */
  async function advanceToNextMatch(): Promise<string | null> {
    if (isSkipping.value || isAdvancing.value) return null
    isSkipping.value = true
    isStopRequested = false
    try {
      const seasons = saveStore.currentSave?.seasons.length
      const known = await offersWorthStopping()
      for (let week = 0; week < MAX_WEEKS_AT_ONCE && !isStopRequested; week++) {
        const matchId = await advanceWeek()
        if (matchId) return matchId
        if (offersToAnswer.value.length > 0) break
        const save = saveStore.currentSave
        if (!save || save.manager?.dismissal || save.seasons.length !== seasons) break
        if ([...(await offersWorthStopping())].some((id) => !known.has(id))) break
      }
      return null
    } finally {
      isSkipping.value = false
    }
  }

  function stopAdvancing(): void {
    isStopRequested = true
  }

  async function scheduleFriendly(match: Match): Promise<void> {
    if (!activeDb.value || isAdvancing.value) return
    await putMatches(activeDb.value, [match])
    await loadMatches()
  }

  async function cancelFriendly(match: Match): Promise<void> {
    if (!activeDb.value || isAdvancing.value || !isFriendly(match)) return
    await activeDb.value.matches
      .where('id')
      .equals(match.id)
      .filter(({ status }) => status === 'scheduled')
      .delete()
    await loadMatches()
  }

  return {
    isSkipping,
    offersToAnswer,
    isMatchFarAway,
    advanceToNextMatch,
    stopAdvancing,
    scheduleFriendly,
    cancelFriendly,
    currentDate,
    upcomingMatches,
    isAdvancing,
    pendingWeekMatches,
    hasDoubleMatchWeek,
    loadMatches,
    advanceWeek,
    completeLiveMatch,
  }
})
