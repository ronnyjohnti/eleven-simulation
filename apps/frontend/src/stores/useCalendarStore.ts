import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import {
  DEFAULT_FORMATION,
  advanceDateByDaysUtc,
  applyMatchConsequences,
  calculateStandings,
  createLiveMatch,
  cupPhaseText,
  getDisciplineRules,
  getMatchSuspensions,
  isSeasonComplete,
  localized,
  LocalizedError,
  payPrizes,
  planSeasonRollover,
  planWeek,
  pressTopicOf,
  progressCup,
  scheduledClubMatchesBefore,
  withShootout,
  type SimulationResult,
  type WeekSnapshot,
} from '@eleven/simulation-engine'
import type {
  Club,
  Competition,
  InboxMessage,
  LocalizedText,
  Match,
  TacticalSetup,
  Player,
  SeasonSnapshot,
} from '@eleven/shared-types'
import { useActiveDb } from '@/composables/useActiveDb'
import { useSaveStore } from './useSaveStore'
import savesRepo from '@/db/applicationRepos/savesRepo'
import inboxRepo, { stampArrival } from '@/db/repositories/inboxRepo'
import { getClubTactics } from '@/db/repositories/tacticsRepo'
import { GAME_ROUTES } from '@/router/routes'
import type { SaveDatabase } from '@/db/saveDatabase'

const RECENT_PRESS_TOPICS = 4

async function getSavedTactics(
  db: SaveDatabase,
  clubId: string,
  players: Player[],
): Promise<TacticalSetup | null> {
  const playerMap = new Map(players.map((player) => [player.id, player]))

  // Formation, style and instructions are kept even when there is no usable lineup
  let withoutLineup: TacticalSetup | null = null

  // 1. Try Dexie table first
  try {
    const record = await getClubTactics(db, clubId)
    if (record) {
      withoutLineup = {
        formation: record.formation ?? DEFAULT_FORMATION,
        style: record.style ?? 'balanced',
        instructions: record.instructions ?? [],
        lineup: [],
        substitutes: [],
      }
    }
    if (record && Array.isArray(record.lineup) && record.lineup.length === 11) {
      const lineupPlayerIds = record.lineup.map((e) => e.playerId).filter(Boolean)
      if (new Set(lineupPlayerIds).size === 11 && lineupPlayerIds.every((id) => playerMap.has(id))) {
        return {
          formation: record.formation ?? DEFAULT_FORMATION,
          style: record.style ?? 'balanced',
          instructions: record.instructions ?? [],
          lineup: record.lineup.map((entry, index) => ({
            player: playerMap.get(entry.playerId)!,
            playerId: entry.playerId,
            position: entry.position,
            slot: entry.slot ?? index,
          })),
          substitutes: record.substitutePlayerIds
            .map((id) => playerMap.get(id))
            .filter((p): p is Player => !!p),
          players,
        }
      }
    }
  } catch {
    // Fallback to localStorage
  }

  // 2. Fallback to localStorage with safe try/catch
  try {
    const saved = localStorage.getItem(`eleven:tactics:${clubId}`)
    if (!saved) return withoutLineup

    const parsed: unknown = JSON.parse(saved)
    if (!parsed || typeof parsed !== 'object') return withoutLineup
    const setup = parsed as Partial<TacticalSetup>
    const lineup = setup.lineup
    if (!Array.isArray(lineup) || lineup.length !== 11) return withoutLineup

    const lineupPlayerIds: string[] = []
    for (const entry of lineup) {
      const pId = entry?.player?.id ?? (entry as { playerId?: string })?.playerId
      if (!pId || !playerMap.has(pId)) return withoutLineup
      lineupPlayerIds.push(pId)
    }

    // Comparing player IDs rather than object references prevents duplicated entries
    if (new Set(lineupPlayerIds).size !== 11) return withoutLineup

    return {
      formation: setup.formation ?? DEFAULT_FORMATION,
      style: setup.style ?? 'balanced',
      instructions: Array.isArray(setup.instructions) ? setup.instructions : [],
      lineup: lineup.map((entry, index) => {
        const pId = entry.player?.id ?? (entry as { playerId?: string }).playerId!
        return {
          player: playerMap.get(pId)!,
          playerId: pId,
          position: entry.position,
          slot: entry.slot ?? index,
        }
      }),
      substitutes: (setup.substitutes ?? [])
        .map((s) => (typeof s === 'string' ? playerMap.get(s) : playerMap.get(s.id)))
        .filter((p): p is Player => !!p)
        .slice(0, 7),
      players,
    }
  } catch {
    return withoutLineup
  }
}

function matchSubtitle(match: Match, competition: Competition | undefined): LocalizedText {
  const name = competition?.name ?? '—'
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
  const upcomingMatches = ref<Match[]>([])
  const completedMatches = ref<Match[]>([])
  const isAdvancing = ref(false)

  const isSeasonFinished = computed(() => {
    if (upcomingMatches.value.length > 0) return false
    if (completedMatches.value.length === 0) return false
    const playerClubId = saveStore.currentSave?.playerClubId
    if (!playerClubId) return false
    const activeLeagueMatches = completedMatches.value.filter(
      (m) => m.homeClubId === playerClubId || m.awayClubId === playerClubId,
    )
    return isSeasonComplete(activeLeagueMatches)
  })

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
    const matches = await activeDb.value.matches.toArray()
    upcomingMatches.value = matches
      .filter((match) => match.status === 'scheduled' || match.status === 'live')
      .sort((a, b) => Date.parse(a.date) - Date.parse(b.date))
    completedMatches.value = matches
      .filter((match) => match.status === 'simulated')
      .sort((a, b) => Date.parse(b.date) - Date.parse(a.date))
  }

  async function completeLiveMatch(matchId: string, result: SimulationResult): Promise<void> {
    const db = activeDb.value
    if (!db) throw new Error('No active save is available')
    const match = await db.matches.get(matchId)
    if (!match || match.status !== 'live') throw new Error('The live match could not be found')

    const homeClubId = match.homeClubId ?? match.homeClub?.id ?? ''
    const awayClubId = match.awayClubId ?? match.awayClub?.id ?? ''
    const involvedClubIds = new Set([homeClubId, awayClubId])

    const allPlayers = await db.players.toArray()
    const matchPlayers = allPlayers.filter((player) => involvedClubIds.has(player.clubId ?? ''))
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
      const homeName = clubsById.get(homeClubId)?.shortName ?? homeClubId
      const awayName = clubsById.get(awayClubId)?.shortName ?? awayClubId
      inboxItems.push({
        id: `inbox_match_${match.id}`,
        clubId: playerClubId,
        date: receivedDate,
        category: 'match',
        text: {
          title: localized('news.match.title', {
            home: homeName,
            away: awayName,
            homeGoals: result.result.homeGoals,
            awayGoals: result.result.awayGoals,
          }),
          subtitle: matchSubtitle(completedMatch, competition),
        },
        read: false,
        actionRoute: GAME_ROUTES.COMPETITIONS,
      })
      const injured = updatedPlayers.filter(
        (p) => p.clubId === playerClubId && (p.injuryMatchesRemaining ?? 0) > 0,
      )
      for (const p of injured) {
        inboxItems.push({
          id: `inbox_dm_${match.id}_${p.id}`,
          clubId: playerClubId,
          date: receivedDate,
          category: 'medical',
          text: {
            title: localized('news.injury.title', { player: p.displayName ?? p.name }),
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

      const progress = progressCup({
        saveId: saveStore.currentSave.id,
        playerClubId: saveStore.currentSave.playerClubId,
        date: saveStore.currentSave.currentDate,
        cup: competition,
        matches: currentCupMatches,
        clubs: allClubs,
      })
      if (progress) {
        updatedCompetition = progress.cup
        extraCupMatches.push(...progress.updatedMatches, ...progress.newMatches)
        paidClubs = payPrizes(allClubs, progress.prizes, receivedDate)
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
      [db.matches, db.competitions, db.players, db.clubs, db.inbox_messages],
      async () => {
        await db.matches.put(completedMatch)
        if (extraCupMatches.length > 0) {
          await db.matches.bulkPut(extraCupMatches)
        }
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

    isAdvancing.value = true
    try {
      const currentMatches = await db.matches.toArray()
      if (currentMatches.some((match) => match.status === 'live')) {
        throw new LocalizedError(localized('errors.matchInProgress'))
      }

      // Another club match from the week already simulated: play it before moving to the next week
      const pendingMatch = scheduledClubMatchesBefore(
        currentMatches,
        save.playerClubId,
        save.currentDate,
      )[0]
      if (pendingMatch) {
        const { homeClubId, awayClubId } = pendingMatch
        const players = await db.players.where('clubId').anyOf([homeClubId, awayClubId]).toArray()
        const savedTactics = await getSavedTactics(
          db,
          save.playerClubId,
          players.filter((player) => player.clubId === save.playerClubId),
        )
        await db.matches.put(createLiveMatch(pendingMatch, players, save.playerClubId, savedTactics))
        await loadMatches()
        return pendingMatch.id
      }

      // Collect complete snapshot for functional core simulation
      const [
        allClubs,
        allPlayers,
        allCompetitions,
        allOffers,
        allObligations,
        savedTrainingPlan,
        staff,
        inbox,
      ] = await Promise.all([
          db.clubs.toArray(),
          db.players.toArray(),
          db.competitions.toArray(),
          db.transfer_offers.toArray(),
          db.transfer_obligations.toArray(),
          db.training_plans.get(save.playerClubId),
          db.staff.where('clubId').equals(save.playerClubId).toArray(),
          inboxRepo.getByClubId(save.playerClubId),
        ])

      const userClubPlayers = allPlayers.filter((p) => p.clubId === save.playerClubId)
      const savedTactics = await getSavedTactics(db, save.playerClubId, userClubPlayers)

      const snapshot: WeekSnapshot = {
        saveId: save.id,
        playerClubId: save.playerClubId,
        currentDate: save.currentDate,
        careerMode: save.careerMode,
        matches: currentMatches,
        competitions: allCompetitions,
        clubs: allClubs,
        players: allPlayers,
        staff,
        savedTactics,
        transferOffers: allOffers,
        transferObligations: allObligations,
        recentPressTopics: inbox
          .flatMap((message) => pressTopicOf(message) ?? [])
          .slice(0, RECENT_PRESS_TOPICS),
        ...(savedTrainingPlan
          ? {
              trainingPlan: {
                focus: savedTrainingPlan.focus,
                ...(savedTrainingPlan.intensity !== undefined
                  ? { intensity: savedTrainingPlan.intensity }
                  : {}),
                clubId: save.playerClubId,
                weekId: 'recurring',
                ...(savedTrainingPlan.sessions ? { sessions: savedTrainingPlan.sessions } : {}),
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
          if (patch.completedMatches.length > 0) {
            await db.matches.bulkPut(patch.completedMatches)
          }
          if (patch.newMatches.length > 0) {
            await db.matches.bulkPut(patch.newMatches)
          }
          if (patch.liveMatch) {
            await db.matches.put(patch.liveMatch)
          }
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
          if (patch.inboxMessages.length > 0 && db.inbox_messages) {
            await db.inbox_messages.bulkPut(stampArrival(patch.inboxMessages))
          }
        },
      )

      // Atomically update Save date metadata
      await savesRepo.update(save.id, {
        currentDate: patch.nextDate,
        updatedAt: new Date().toISOString(),
      })
      saveStore.updateCurrentSaveDate(patch.nextDate)

      await refreshPlayerClub()
      await loadMatches()
      return patch.userMatchId ?? null
    } finally {
      isAdvancing.value = false
    }
  }

  async function advanceToNextSeason(): Promise<SeasonSnapshot | null> {
    const save = saveStore.currentSave
    const db = activeDb.value
    if (!save || !db) throw new Error('No active save is available')
    if (isAdvancing.value) return null

    isAdvancing.value = true
    try {
      const competitions = await db.competitions.toArray()
      const activeCompetition = competitions
        .filter((comp) => comp.type === 'league' && comp.clubIds.includes(save.playerClubId))
        .sort((a, b) => b.seasonId.localeCompare(a.seasonId))[0]
      if (!activeCompetition) return null

      const compMatches = await db.matches
        .where('competitionId')
        .equals(activeCompetition.id)
        .toArray()
      if (!isSeasonComplete(compMatches)) return null

      const [allClubs, allPlayers, allMatches, youthPlayers] = await Promise.all([
        db.clubs.toArray(),
        db.players.toArray(),
        db.matches.toArray(),
        db.youth_players.where('clubId').equals(save.playerClubId).toArray(),
      ])

      // Pure functional core: plan season rollover
      const patch = planSeasonRollover({
        saveId: save.id,
        playerClubId: save.playerClubId,
        currentDate: save.currentDate,
        careerMode: save.careerMode,
        activeCompetition,
        competitions,
        clubs: allClubs,
        players: allPlayers,
        matches: allMatches,
        youthPlayers,
      })

      // Single atomic transaction for next season rollover
      await db.transaction(
        'rw',
        [
          db.players,
          db.clubs,
          db.competitions,
          db.matches,
          db.youth_players,
          db.transfer_offers,
          db.inbox_messages,
        ],
        async () => {
          await db.players.bulkPut(patch.rolledPlayers)
          if (patch.updatedClubs.length > 0) {
            await db.clubs.bulkPut(patch.updatedClubs)
          }
          await db.competitions.bulkPut(patch.nextCompetitions)
          await db.matches.bulkPut(patch.nextMatches)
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
          if (patch.seasonInbox.length > 0 && db.inbox_messages) {
            await db.inbox_messages.bulkPut(stampArrival(patch.seasonInbox))
          }
        },
      )

      const updatedSeasons = [...save.seasons, patch.seasonSnapshot]
      await savesRepo.update(save.id, {
        currentDate: patch.nextStartDate,
        updatedAt: new Date().toISOString(),
        seasons: updatedSeasons,
      })
      saveStore.updateCurrentSaveDate(patch.nextStartDate, updatedSeasons)
      await refreshPlayerClub()
      await loadMatches()
      return patch.seasonSnapshot
    } finally {
      isAdvancing.value = false
    }
  }

  return {
    currentDate,
    upcomingMatches,
    completedMatches,
    isAdvancing,
    isSeasonFinished,
    pendingWeekMatches,
    hasDoubleMatchWeek,
    loadMatches,
    advanceWeek,
    advanceToNextSeason,
    completeLiveMatch,
  }
})
