import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import type Dexie from 'dexie'
import type { Table } from 'dexie'
import {
  advanceCupRound,
  applyPromotionRelegation,
  applyWeeklyTraining,
  buildSeasonSnapshot,
  calculateStandings,
  calculateWeeklyFinances,
  createNextSeasonCompetition,
  generateAIOffers,
  generateCupDraw,
  generateYouthIntake,
  hashSeed,
  isSeasonComplete,
  processTransferObligationsForDate,
  rolloverPlayersForNewSeason,
  simulateMatch,
  type TrainingPlan,
  type SimulationResult,
  type TeamMatchInput,
} from '@eleven/simulation-engine'
import type {
  Club,
  Competition,
  InboxMessage,
  Match,
  MatchStats,
  MatchTactics,
  Player,
  PositionCode,
  Save,
  SeasonSnapshot,
  TransferObligation,
  TransferOffer,
} from '@eleven/shared-types'
import { useActiveDb } from '@/composables/useActiveDb'
import { useSaveStore } from './useSaveStore'
import { useTransferStore } from './useTransferStore'
import savesRepo from '@/db/applicationRepos/savesRepo'

type SaveDatabase = Dexie & {
  clubs: Table<Club, string>
  players: Table<Player, string>
  competitions: Table<Competition, string>
  matches: Table<Match, string>
  training_plans: Table<TrainingPlan & { id: string }, string>
  transfer_offers: Table<TransferOffer, string>
  transfer_obligations: Table<TransferObligation, string>
  youth_players: Table<Player, string>
  inbox_messages: Table<InboxMessage, string>
}

function transferOfferSeed(saveId: string, weekDate: string): number {
  let seed = 0
  for (const character of `${saveId}:${weekDate}`) {
    seed = Math.imul(seed ^ character.charCodeAt(0), 16777619)
  }
  return seed >>> 0
}

const POSITION_CODES: PositionCode[] = [
  'GK',
  'CB',
  'LB',
  'RB',
  'LWB',
  'RWB',
  'CDM',
  'CM',
  'LM',
  'RM',
  'CAM',
  'LW',
  'RW',
  'CF',
  'ST',
]

function playerRating(player: Player): number {
  const attributes = Object.values(player.attributes)
  const baseRating = attributes.reduce((total, value) => total + value, 0) / attributes.length
  return baseRating + (player.fitness - 75) * 0.1 + (player.morale - 70) * 0.04
}

function bestPosition(player: Player): PositionCode {
  return (
    [...player.positions]
      .filter((position) => POSITION_CODES.includes(position.code))
      .sort((a, b) => b.familiarity - a.familiarity)[0]?.code ?? 'CM'
  )
}

function buildTactics(players: Player[]): MatchTactics {
  const goalkeepers = players
    .filter((player) => bestPosition(player) === 'GK')
    .sort((a, b) => {
      const familiarity = (player: Player) =>
        player.positions.find((position) => position.code === 'GK')?.familiarity ?? 0
      return familiarity(b) - familiarity(a) || b.attributes.reflexes - a.attributes.reflexes
    })
  const goalkeeper =
    goalkeepers[0] ?? [...players].sort((a, b) => b.attributes.reflexes - a.attributes.reflexes)[0]
  const outfieldPlayers = players
    .filter((player) => player.id !== goalkeeper?.id)
    .sort((a, b) => playerRating(b) - playerRating(a))
  const starters = [...(goalkeeper ? [goalkeeper] : []), ...outfieldPlayers.slice(0, 10)]
  if (starters.length < 11) {
    throw new Error('Each club needs at least 11 players to simulate a match')
  }

  const startingIds = new Set(starters.map((player) => player.id))
  return {
    formation: '4-3-3',
    style: 'balanced',
    instructions: [],
    lineup: starters.map((player, index) => ({
      playerId: player.id,
      position:
        index === 0 && goalkeeper
          ? 'GK'
          : bestPosition(player) === 'GK'
            ? 'CM'
            : bestPosition(player),
      slot: index,
    })),
    substitutes: players
      .filter((player) => !startingIds.has(player.id))
      .sort((a, b) => playerRating(b) - playerRating(a))
      .slice(0, 7)
      .map((player) => player.id),
  }
}

function getSavedTactics(clubId: string, players: Player[]): MatchTactics | null {
  const saved = localStorage.getItem(`eleven:tactics:${clubId}`)
  if (!saved) return null

  const parsed: unknown = JSON.parse(saved)
  if (!parsed || typeof parsed !== 'object') {
    throw new Error(`Tactical setup for club "${clubId}" is invalid`)
  }
  const setup = parsed as Partial<MatchTactics>
  const playerIds = new Set(players.map((player) => player.id))
  const lineup = setup.lineup
  if (
    !Array.isArray(lineup) ||
    lineup.length !== 11 ||
    lineup.some((entry) => !entry || !playerIds.has(entry.playerId)) ||
    new Set(lineup.map((entry) => entry.playerId)).size !== 11 ||
    !Array.isArray(setup.instructions) ||
    !Array.isArray(setup.substitutes)
  ) {
    return null
  }

  const goalkeeper = players.find((player) => bestPosition(player) === 'GK')
  if (!goalkeeper || !lineup.some((entry) => entry.playerId === goalkeeper.id)) return null
  return {
    formation: setup.formation ?? '4-4-2',
    style: setup.style ?? 'balanced',
    instructions: setup.instructions,
    lineup: lineup.map((entry) => ({
      playerId: entry.playerId,
      position: entry.position,
      ...(entry.slot !== undefined ? { slot: entry.slot } : {}),
    })),
    substitutes: setup.substitutes.filter((playerId) => playerIds.has(playerId)).slice(0, 7),
  }
}

function emptyMatchStats(): MatchStats {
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

async function createTeamInput(
  clubId: string,
  playersTable: Table<Player, string>,
  roster?: Player[],
): Promise<TeamMatchInput> {
  const allPlayers = roster ?? (await playersTable.where('clubId').equals(clubId).toArray())
  const players = allPlayers.filter(
    (player) =>
      player.clubId === clubId &&
      !player.injuryMatchesRemaining &&
      !player.suspensionMatchesRemaining,
  )
  if (players.length < 11) {
    throw new Error(`Club "${clubId}" has fewer than 11 available players`)
  }
  return { clubId, tactics: buildTactics(players), players }
}

function applyMatchConsequences(
  match: Match,
  result: SimulationResult,
  players: Player[],
  seasonId: string,
): Player[] {
  const performanceByPlayer = new Map(
    result.playerPerformances.map((performance) => [performance.playerId, performance]),
  )
  const outcomeByClub = new Map<string, number>()
  if (result.result.homeGoals > result.result.awayGoals) {
    outcomeByClub.set(match.homeClubId, 2)
    outcomeByClub.set(match.awayClubId, -2)
  } else if (result.result.homeGoals < result.result.awayGoals) {
    outcomeByClub.set(match.homeClubId, -2)
    outcomeByClub.set(match.awayClubId, 2)
  } else {
    outcomeByClub.set(match.homeClubId, 0)
    outcomeByClub.set(match.awayClubId, 0)
  }

  const playerEvents = new Map<string, Match['events']>()
  for (const event of result.events) {
    if (!event.playerId) continue
    const events = playerEvents.get(event.playerId) ?? []
    events.push(event)
    playerEvents.set(event.playerId, events)
  }

  return players.map((player) => {
    const performance = performanceByPlayer.get(player.id)
    const events = playerEvents.get(player.id) ?? []
    const injuryMatchesRemaining = Math.max(0, (player.injuryMatchesRemaining ?? 0) - 1)
    const suspensionMatchesRemaining = Math.max(0, (player.suspensionMatchesRemaining ?? 0) - 1)
    const clubOutcome = outcomeByClub.get(player.clubId ?? '') ?? 0
    const played = (performance?.minutesPlayed ?? 0) > 0
    const goals = performance?.goals ?? 0
    const assists =
      performance?.assists ??
      result.events.filter((event) => event.type === 'goal' && event.relatedPlayerId === player.id)
        .length
    const yellowCards = performance?.yellowCards ?? 0
    const redCards = performance?.redCards ?? 0
    const injured = performance?.injured ?? events.some((event) => event.type === 'injury')
    let updatedPlayer: Player = {
      ...player,
      injuryMatchesRemaining: injured
        ? Math.max(injuryMatchesRemaining, 1)
        : injuryMatchesRemaining,
      suspensionMatchesRemaining:
        redCards > 0 ? Math.max(suspensionMatchesRemaining, 1) : suspensionMatchesRemaining,
    }

    if (performance) updatedPlayer.fitness = performance.fitness
    if (played) {
      const matchRating = Math.max(
        4,
        Math.min(
          10,
          6 +
            (clubOutcome > 0 ? 0.2 : clubOutcome < 0 ? -0.2 : 0) +
            goals * 0.8 +
            assists * 0.4 -
            yellowCards * 0.4 -
            redCards * 2,
        ),
      )
      const existing = updatedPlayer.history.find((entry) => entry.seasonId === seasonId)
      const history = updatedPlayer.history.filter((entry) => entry.seasonId !== seasonId)
      history.push(
        existing
          ? {
              ...existing,
              appearances: existing.appearances + 1,
              goals: existing.goals + goals,
              assists: (existing.assists ?? 0) + assists,
              averageRating:
                (existing.averageRating * existing.appearances + matchRating) /
                (existing.appearances + 1),
            }
          : {
              seasonId,
              clubId: updatedPlayer.clubId ?? match.homeClubId,
              appearances: 1,
              goals,
              assists,
              averageRating: matchRating,
            },
      )
      updatedPlayer = {
        ...updatedPlayer,
        history,
        morale: Math.max(
          0,
          Math.min(
            100,
            player.morale +
              clubOutcome +
              goals * 2 -
              yellowCards -
              redCards * 3 -
              (injured ? 2 : 0),
          ),
        ),
      }
    } else {
      updatedPlayer.morale = Math.max(0, Math.min(100, player.morale - (injured ? 2 : 0)))
    }

    return updatedPlayer
  })
}

export const useCalendarStore = defineStore('calendar', () => {
  const saveStore = useSaveStore()
  const { activeDb } = useActiveDb()
  const currentDate = computed(() => saveStore.currentSave?.currentDate || new Date().toISOString())
  const upcomingMatches = ref<Match[]>([])
  const completedMatches = ref<Match[]>([])
  const isAdvancing = ref(false)
  const isSeasonFinished = computed(
    () => upcomingMatches.value.length === 0 && completedMatches.value.length > 0,
  )

  async function loadMatches(): Promise<void> {
    if (!activeDb.value) return
    const matches = await (activeDb.value as SaveDatabase).matches.toArray()
    upcomingMatches.value = matches
      .filter((match) => match.status === 'scheduled' || match.status === 'live')
      .sort((a, b) => Date.parse(a.date) - Date.parse(b.date))
    completedMatches.value = matches
      .filter((match) => match.status === 'simulated')
      .sort((a, b) => Date.parse(b.date) - Date.parse(a.date))
  }

  async function processCupCompetitions(
    db: SaveDatabase,
    referenceDateIso: string,
    playerClubId: string,
    saveId: string,
    clubsById: Map<string, Club>,
  ): Promise<InboxMessage[]> {
    const messages: InboxMessage[] = []
    const competitions = await db.competitions.toArray()
    const cups = competitions.filter((c) => c.type === 'cup' && !c.championId)
    for (const cup of cups) {
      const cupMatches = await db.matches.where('competitionId').equals(cup.id).toArray()
      const nextCupDate = new Date(referenceDateIso)
      nextCupDate.setDate(nextCupDate.getDate() + 14)
      const adv = advanceCupRound(
        cup,
        cupMatches,
        nextCupDate,
        hashSeed(`${saveId}:${cup.id}:${cup.rounds.length}`),
      )
      if (!adv.ready) continue
      if (adv.updatedMatches && adv.updatedMatches.length > 0) {
        await db.matches.bulkPut(adv.updatedMatches)
      }
      if (adv.finished && adv.championId) {
        await db.competitions.put({ ...cup, championId: adv.championId })
        const champName = clubsById.get(adv.championId)?.name ?? adv.championId
        messages.push({
          id: `inbox_cup_champ_${cup.id}_${cup.seasonId}`,
          clubId: playerClubId,
          date: referenceDateIso,
          category: 'competition',
          title: `${cup.name}: ${champName} é campeão!`,
          subtitle: `Temporada ${cup.seasonId} encerrada`,
          read: false,
          actionRoute: '/game/competitions',
        })
      } else if (adv.round && adv.newMatches) {
        await db.competitions.put({ ...cup, rounds: [...cup.rounds, adv.round] })
        await db.matches.bulkPut(adv.newMatches)
        const userTie = adv.newMatches.find(
          (m) => m.homeClubId === playerClubId || m.awayClubId === playerClubId,
        )
        const opponentId = userTie
          ? userTie.homeClubId === playerClubId
            ? userTie.awayClubId
            : userTie.homeClubId
          : null
        const opponentName = opponentId ? (clubsById.get(opponentId)?.name ?? opponentId) : null
        messages.push({
          id: `inbox_cup_draw_${cup.id}_r${adv.round.number}`,
          clubId: playerClubId,
          date: referenceDateIso,
          category: 'competition',
          title: `${cup.name}: Fase ${adv.round.number} sorteada`,
          subtitle: opponentName
            ? `Seu confronto: vs ${opponentName} (${adv.newMatches.length} jogos)`
            : `${adv.newMatches.length} confrontos definidos no mata-mata`,
          read: false,
          actionRoute: '/game/competitions',
        })
      }
    }
    return messages
  }

  async function completeLiveMatch(matchId: string, result: SimulationResult): Promise<void> {
    const db = activeDb.value as SaveDatabase | null
    if (!db) throw new Error('No active save is available')
    const match = await db.matches.get(matchId)
    if (!match || match.status !== 'live') throw new Error('The live match could not be found')
    const involvedClubIds = new Set([match.homeClubId, match.awayClubId])
    const players = (await db.players.toArray()).filter((player) =>
      involvedClubIds.has(player.clubId ?? ''),
    )
    const competition = await db.competitions.get(match.competitionId)
    const updatedPlayers = applyMatchConsequences(
      match,
      result,
      players,
      competition?.seasonId ?? new Date(match.date).getUTCFullYear().toString(),
    )
    const completedMatch = { ...match, status: 'simulated' as const, ...result }
    delete completedMatch.liveState

    const allClubs = await db.clubs.toArray()
    const clubsById = new Map(allClubs.map((c) => [c.id, c]))
    const playerClubId = saveStore.currentSave?.playerClubId
    const inboxItems: InboxMessage[] = []

    if (playerClubId && (match.homeClubId === playerClubId || match.awayClubId === playerClubId)) {
      const homeName = clubsById.get(match.homeClubId)?.shortName ?? match.homeClubId
      const awayName = clubsById.get(match.awayClubId)?.shortName ?? match.awayClubId
      inboxItems.push({
        id: `inbox_match_${match.id}`,
        clubId: playerClubId,
        date: match.date,
        category: 'match',
        title: `Resultado: ${homeName} ${result.result.homeGoals} x ${result.result.awayGoals} ${awayName}`,
        subtitle: `${competition?.name ?? 'Partida'} • Rodada ${match.round}`,
        read: false,
        actionRoute: '/game/competitions',
      })
      const injured = updatedPlayers.filter(
        (p) => p.clubId === playerClubId && (p.injuryMatchesRemaining ?? 0) > 0,
      )
      for (const p of injured) {
        inboxItems.push({
          id: `inbox_dm_${match.id}_${p.id}`,
          clubId: playerClubId,
          date: match.date,
          category: 'medical',
          title: `DM: ${p.displayName ?? p.name} lesionado`,
          subtitle: `Previsão de retorno em ${p.injuryMatchesRemaining} jogo(s)`,
          read: false,
          actionRoute: '/game/squad',
        })
      }
    }

    await db.transaction(
      'rw',
      [db.matches, db.competitions, db.players, db.inbox_messages],
      async () => {
        await db.matches.put(completedMatch)
        await db.players.bulkPut(updatedPlayers)
        if (competition) {
          const allMatches = await db.matches
            .where('competitionId')
            .equals(match.competitionId)
            .toArray()
          await db.competitions.put({
            ...competition,
            ...(competition.type === 'league'
              ? {
                  standings: calculateStandings(
                    allMatches,
                    competition.clubIds,
                    competition.rules.pointsForWin,
                  ),
                }
              : {}),
          })
        }
        if (inboxItems.length > 0 && db.inbox_messages) {
          await db.inbox_messages.bulkPut(inboxItems)
        }
      },
    )

    if (saveStore.currentSave && competition?.type === 'cup') {
      const cupMessages = await processCupCompetitions(
        db,
        saveStore.currentSave.currentDate,
        saveStore.currentSave.playerClubId,
        saveStore.currentSave.id,
        clubsById,
      )
      if (cupMessages.length > 0 && db.inbox_messages) {
        await db.inbox_messages.bulkPut(cupMessages)
      }
    }

    await loadMatches()
  }

  async function advanceWeek(): Promise<string | null> {
    const save = saveStore.currentSave
    const db = activeDb.value as SaveDatabase | null
    if (!save || !db) throw new Error('No active save is available')
    if (isAdvancing.value) return null

    isAdvancing.value = true
    try {
      const currentMatches = await db.matches.toArray()
      if (currentMatches.some((match) => match.status === 'live')) {
        throw new Error('Finish the current match before advancing the week')
      }
      const nextDate = new Date(currentDate.value)
      nextDate.setDate(nextDate.getDate() + 7)
      const matchesToSimulate = currentMatches.filter(
        (match) => match.status === 'scheduled' && Date.parse(match.date) < nextDate.getTime(),
      )
      const savedTrainingPlan = await db.training_plans.get(save.playerClubId)
      const trainingPlan: TrainingPlan = {
        focus: savedTrainingPlan?.focus ?? 'physical',
        intensity: savedTrainingPlan?.intensity ?? 50,
        clubId: save.playerClubId,
        weekId: 'recurring',
        ...(savedTrainingPlan?.sessions ? { sessions: savedTrainingPlan.sessions } : {}),
      }
      const allPlayers = await db.players.toArray()
      const trainedPlayers = applyWeeklyTraining(
        allPlayers.filter((player) => player.clubId === save.playerClubId),
        trainingPlan,
      )
      const trainedPlayerMap = new Map(trainedPlayers.map((player) => [player.id, player]))
      const simulationRoster = allPlayers.map((player) => trainedPlayerMap.get(player.id) ?? player)
      const clubs = await db.clubs.toArray()
      const existingTransferOffers = await db.transfer_offers.toArray()
      const existingTransferOfferIds = new Set(existingTransferOffers.map((offer) => offer.id))
      const weeklyTransferOffers = generateAIOffers(
        clubs,
        allPlayers,
        transferOfferSeed(save.id, nextDate.toISOString()),
        nextDate.toISOString(),
        save.playerClubId,
      ).filter((offer) => !existingTransferOfferIds.has(offer.id))
      const homeMatchClubIds = new Set(matchesToSimulate.map((match) => match.homeClubId))
      const playersByClub = new Map<string, Player[]>()
      for (const player of allPlayers) {
        if (!player.clubId) continue
        const clubPlayers = playersByClub.get(player.clubId) ?? []
        clubPlayers.push(player)
        playersByClub.set(player.clubId, clubPlayers)
      }
      const updatedClubs = clubs.map((club) => {
        const result = calculateWeeklyFinances(club, playersByClub.get(club.id) ?? [], {
          date: nextDate.toISOString(),
          homeMatch: homeMatchClubIds.has(club.id),
        })
        const revenues = [
          ...club.finances.revenues,
          ...(result.breakdown.sponsorshipRevenue > 0
            ? [
                {
                  amount: result.breakdown.sponsorshipRevenue,
                  category: 'Patrocínio',
                  description: 'Receita semanal de patrocínio',
                  date: nextDate.toISOString(),
                },
              ]
            : []),
          ...(result.breakdown.ticketRevenue > 0
            ? [
                {
                  amount: result.breakdown.ticketRevenue,
                  category: 'Ingressos',
                  description: 'Receita de jogo em casa',
                  date: nextDate.toISOString(),
                },
              ]
            : []),
        ].slice(-100)
        const expenses = [
          ...club.finances.expenses,
          ...(result.breakdown.wages > 0
            ? [
                {
                  amount: result.breakdown.wages,
                  category: 'Salários',
                  description: 'Folha salarial semanal',
                  date: nextDate.toISOString(),
                },
              ]
            : []),
          ...(result.breakdown.debtInterest > 0
            ? [
                {
                  amount: result.breakdown.debtInterest,
                  category: 'Juros',
                  description: 'Juros semanais de dívidas',
                  date: nextDate.toISOString(),
                },
              ]
            : []),
        ].slice(-100)
        return {
          ...club,
          finances: {
            ...club.finances,
            balance: result.balance,
            weeklyWage: result.weeklyWages,
            revenues,
            expenses,
          },
        }
      })
      const userMatch = matchesToSimulate
        .filter(
          (match) =>
            match.homeClubId === save.playerClubId || match.awayClubId === save.playerClubId,
        )
        .sort((a, b) => Date.parse(a.date) - Date.parse(b.date))[0]
      const matchesToSimulateInBackground = matchesToSimulate.filter(
        (match) => match.id !== userMatch?.id,
      )

      const simRosterByClub = new Map<string, Player[]>()
      for (const player of simulationRoster) {
        if (!player.clubId) continue
        const list = simRosterByClub.get(player.clubId) ?? []
        list.push(player)
        simRosterByClub.set(player.clubId, list)
      }

      const simulationResults = await Promise.all(
        matchesToSimulateInBackground.map(async (match) => {
          const [home, away] = await Promise.all([
            createTeamInput(match.homeClubId, db.players, simRosterByClub.get(match.homeClubId) ?? []),
            createTeamInput(match.awayClubId, db.players, simRosterByClub.get(match.awayClubId) ?? []),
          ])
          return {
            match,
            result: simulateMatch(home, away, match.seed),
          }
        }),
      )
      const competitionById = new Map(
        (await db.competitions.toArray()).map((competition) => [competition.id, competition]),
      )
      const affectedPlayersById = new Map(trainedPlayers.map((player) => [player.id, player]))
      for (const { match, result } of simulationResults) {
        const competition = competitionById.get(match.competitionId)
        const players = [
          ...(simRosterByClub.get(match.homeClubId) ?? []),
          ...(simRosterByClub.get(match.awayClubId) ?? []),
        ]
        for (const player of applyMatchConsequences(
          match,
          result,
          players,
          competition?.seasonId ?? new Date(match.date).getUTCFullYear().toString(),
        )) {
          affectedPlayersById.set(player.id, player)
        }
      }
      let liveMatch: Match | undefined
      if (userMatch) {
        const [home, away] = await Promise.all([
          createTeamInput(userMatch.homeClubId, db.players, simRosterByClub.get(userMatch.homeClubId) ?? []),
          createTeamInput(userMatch.awayClubId, db.players, simRosterByClub.get(userMatch.awayClubId) ?? []),
        ])
        const homeTactics =
          userMatch.homeClubId === save.playerClubId
            ? (getSavedTactics(save.playerClubId, home.players) ?? home.tactics)
            : home.tactics
        const awayTactics =
          userMatch.awayClubId === save.playerClubId
            ? (getSavedTactics(save.playerClubId, away.players) ?? away.tactics)
            : away.tactics
        const scheduledMatch = { ...userMatch }
        delete scheduledMatch.result
        liveMatch = {
          ...scheduledMatch,
          status: 'live',
          events: [],
          tactics: { home: homeTactics, away: awayTactics },
          stats: emptyMatchStats(),
        }
      }

      const existingObligations = await db.transfer_obligations.toArray()
      const obligationResult = processTransferObligationsForDate({
        obligations: existingObligations,
        clubs: updatedClubs,
        currentDate: nextDate.toISOString(),
        playerClubId: save.playerClubId,
        careerMode: save.careerMode,
      })

      const clubsById = new Map(clubs.map((c) => [c.id, c]))
      const playersById = new Map(allPlayers.map((p) => [p.id, p]))
      const weekInbox: InboxMessage[] = []
      for (const offer of weeklyTransferOffers) {
        if (offer.toClubId === save.playerClubId || offer.fromClubId === save.playerClubId) {
          const targetPlayer = playersById.get(offer.playerId)
          const fromName = clubsById.get(offer.fromClubId)?.shortName ?? offer.fromClubId
          const toName = clubsById.get(offer.toClubId)?.shortName ?? offer.toClubId
          weekInbox.push({
            id: `inbox_offer_${offer.id}`,
            clubId: save.playerClubId,
            date: nextDate.toISOString(),
            category: 'transfer',
            title: `Proposta por ${targetPlayer?.displayName ?? targetPlayer?.name ?? offer.playerId}`,
            subtitle: `${fromName} → ${toName} • € ${(offer.fee / 1_000_000).toFixed(2)}M`,
            read: false,
            actionRoute: '/game/transfers',
          })
        }
      }

      // Generate Press Conference or Locker Room Dilemma occasionally (~30% chance per week)
      const weekSeed = hashSeed(`${save.id}:${save.playerClubId}:events:${nextDate.toISOString().slice(0, 10)}`)
      const squadPlayers = await db.players.where('clubId').equals(save.playerClubId).toArray()
      if (squadPlayers.length > 0 && weekSeed % 10 < 3) {
        if (weekSeed % 2 === 0) {
          const eventId = `press_${nextDate.toISOString().slice(0, 10)}`
          weekInbox.push({
            id: eventId,
            clubId: save.playerClubId,
            date: nextDate.toISOString(),
            category: 'press',
            title: 'Coletiva de Imprensa: Expectativas para a rodada',
            subtitle: 'Jornalistas questionam sobre a ambição da equipe',
            body: 'Os repórteres querem saber qual é o plano de jogo e o objetivo da equipe na sequência da competição.',
            read: false,
            options: [
              {
                id: 'opt_1',
                label: '🔥 "Jogaremos sempre para vencer com postura ofensiva!"',
                responseMessage: 'Declaração entusiasmou o elenco (+4 de moral) e a torcida aplaudiu.',
                moraleDelta: 4,
              },
              {
                id: 'opt_2',
                label: '🛡️ "O foco é na consistência defensiva e humildade."',
                responseMessage: 'O elenco compreendeu a estratégia e manteve a serenidade (+2 de moral).',
                moraleDelta: 2,
              },
              {
                id: 'opt_3',
                label: '🤐 "Prefiro não comentar sobre táticas publicamente."',
                responseMessage: 'Entrevista curta e sem repercussões no vestiário.',
                moraleDelta: 0,
              },
            ],
          })
        } else {
          const unhappyPlayer =
            squadPlayers.find((p) => (p.morale ?? 70) < 65) ||
            squadPlayers[weekSeed % squadPlayers.length]
          const pName = unhappyPlayer?.displayName || unhappyPlayer?.name || 'Jogador'
          const eventId = `locker_${unhappyPlayer?.id ?? 'p'}_${nextDate.toISOString().slice(0, 10)}`
          weekInbox.push({
            id: eventId,
            clubId: save.playerClubId,
            date: nextDate.toISOString(),
            category: 'locker_room',
            title: `Conversa com ${pName}`,
            subtitle: 'Atleta solicitou uma reunião com o treinador',
            body: `${pName} procurou a comissão técnica para conversar sobre o seu momento na equipe e seus objetivos na temporada.`,
            read: false,
            options: [
              {
                id: 'opt_1',
                label: '🤝 "Conto com você, terá mais oportunidades em breve!"',
                responseMessage: `${pName} ficou motivado com a promessa (+10 de moral).`,
                moraleDelta: 10,
                ...(unhappyPlayer ? { playerId: unhappyPlayer.id } : {}),
              },
              {
                id: 'opt_2',
                label: '🏋️ "Precisa demonstrar mais dedicação nos treinos."',
                responseMessage: `${pName} aceitou a cobrança mas sentiu a pressão (-4 de moral).`,
                moraleDelta: -4,
                ...(unhappyPlayer ? { playerId: unhappyPlayer.id } : {}),
              },
              {
                id: 'opt_3',
                label: '📦 "Se não estiver satisfeito, avaliaremos propostas."',
                responseMessage: `${pName} foi avisado de que poderá ser negociado caso cheguem ofertas.`,
                moraleDelta: 0,
                ...(unhappyPlayer ? { playerId: unhappyPlayer.id } : {}),
              },
            ],
          })
        }
      }

      const competitionIds = new Set(matchesToSimulate.map((match) => match.competitionId))
      await db.transaction(
        'rw',
        [
          db.matches,
          db.competitions,
          db.players,
          db.clubs,
          db.transfer_offers,
          db.transfer_obligations,
          db.inbox_messages,
        ],
        async () => {
          const completedBatch = simulationResults.map(({ match, result }) => {
            const completedMatch = { ...match, status: 'simulated' as const, ...result }
            delete completedMatch.liveState
            return completedMatch
          })
          if (completedBatch.length > 0) {
            await db.matches.bulkPut(completedBatch)
          }

          if (liveMatch) await db.matches.put(liveMatch)
          if (affectedPlayersById.size > 0) {
            await db.players.bulkPut([...affectedPlayersById.values()])
          }
          await db.clubs.bulkPut(obligationResult.clubs)
          if (obligationResult.obligations.length > 0) {
            await db.transfer_obligations.bulkPut(obligationResult.obligations)
          }
          if (weeklyTransferOffers.length > 0) {
            await db.transfer_offers.bulkPut(weeklyTransferOffers)
          }
          if (weekInbox.length > 0 && db.inbox_messages) {
            await db.inbox_messages.bulkPut(weekInbox)
          }

          for (const competitionId of competitionIds) {
            const competition = await db.competitions.get(competitionId)
            if (!competition) continue
            const allMatches = await db.matches
              .where('competitionId')
              .equals(competitionId)
              .toArray()
            await db.competitions.put({
              ...competition,
              ...(competition.type === 'league'
                ? {
                    standings: calculateStandings(
                      allMatches,
                      competition.clubIds,
                      competition.rules.pointsForWin,
                    ),
                  }
                : {}),
            })
          }
        },
      )

      const cupInbox = await processCupCompetitions(
        db,
        nextDate.toISOString(),
        save.playerClubId,
        save.id,
        clubsById,
      )
      if (cupInbox.length > 0 && db.inbox_messages) {
        await db.inbox_messages.bulkPut(cupInbox)
      }

      const returnedLoanIds = await useTransferStore().processDueLoanReturns(nextDate.toISOString())
      if (returnedLoanIds.length > 0 && db.inbox_messages) {
        await db.inbox_messages.put({
          id: `loan_return_${nextDate.toISOString().slice(0, 10)}_${returnedLoanIds.length}`,
          clubId: save.playerClubId,
          date: nextDate.toISOString(),
          category: 'transfer',
          title: 'Retorno de empréstimo',
          subtitle: `${returnedLoanIds.length} retorno(s) concluído(s)`,
          body: `${returnedLoanIds.length} jogador(es) concluíram o período de empréstimo e retornaram ao clube de origem.`,
          read: false,
        })
      }

      const updatedSave: Save = {
        ...save,
        currentDate: nextDate.toISOString(),
        updatedAt: new Date().toISOString(),
      }
      await savesRepo.update(save.id, {
        currentDate: updatedSave.currentDate,
        updatedAt: updatedSave.updatedAt,
      })
      saveStore.currentSave = updatedSave
      await loadMatches()
      return userMatch?.id ?? null
    } finally {
      isAdvancing.value = false
    }
  }

  async function advanceToNextSeason(): Promise<SeasonSnapshot | null> {
    if (!saveStore.currentSave || !activeDb.value) return null
    const db = activeDb.value as SaveDatabase
    const save = saveStore.currentSave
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

      const allPlayers = await db.players.toArray()
      const snapshot = buildSeasonSnapshot(
        activeCompetition,
        compMatches,
        allPlayers,
        save.currentDate,
      )

      const nextYear = snapshot.year + 1
      const nextStartDate = new Date(Date.UTC(nextYear, 0, 5))
      const nextStartIso = nextStartDate.toISOString()

      const rolledPlayers = rolloverPlayersForNewSeason(
        allPlayers,
        compMatches,
        activeCompetition.seasonId,
        nextStartIso,
      )

      // Handle Série A <-> Série B promotion & relegation
      const serieAComp = competitions.find((c) => c.id === 'br-serie-a')
      const serieBComp = competitions.find((c) => c.id === 'br-serie-b')
      const clubIdsOverride = new Map<string, string[]>()
      const seasonInbox: InboxMessage[] = []
      const allClubs = await db.clubs.toArray()
      const clubsById = new Map(allClubs.map((c) => [c.id, c]))
      const updatedClubsList: Club[] = []

      if (serieAComp && serieBComp) {
        const [matchesA, matchesB] = await Promise.all([
          db.matches.where('competitionId').equals('br-serie-a').toArray(),
          db.matches.where('competitionId').equals('br-serie-b').toArray(),
        ])
        const standingsA = calculateStandings(
          matchesA,
          serieAComp.clubIds,
          serieAComp.rules.pointsForWin,
        )
        const standingsB = calculateStandings(
          matchesB,
          serieBComp.clubIds,
          serieBComp.rules.pointsForWin,
        )
        const promoRel = applyPromotionRelegation(
          standingsA,
          standingsB,
          serieAComp.rules.relegationSpots || 4,
          serieBComp.rules.promotionSpots || 4,
        )
        clubIdsOverride.set('br-serie-a', promoRel.nextSerieAClubIds)
        clubIdsOverride.set('br-serie-b', promoRel.nextSerieBClubIds)

        const promotedSet = new Set(promoRel.promotedIds)
        const relegatedSet = new Set(promoRel.relegatedIds)
        for (const c of allClubs) {
          if (promotedSet.has(c.id)) {
            updatedClubsList.push({ ...c, competitionId: 'br-serie-a' } as Club)
          } else if (relegatedSet.has(c.id)) {
            updatedClubsList.push({ ...c, competitionId: 'br-serie-b' } as Club)
          }
        }

        const champName = clubsById.get(promoRel.championId)?.name ?? promoRel.championId
        const promotedNames = promoRel.promotedIds
          .map((id) => clubsById.get(id)?.shortName ?? id)
          .join(', ')
        const relegatedNames = promoRel.relegatedIds
          .map((id) => clubsById.get(id)?.shortName ?? id)
          .join(', ')

        seasonInbox.push({
          id: `inbox_season_${nextYear}`,
          clubId: save.playerClubId,
          date: nextStartIso,
          category: 'competition',
          title: `Fim da Temporada ${snapshot.year}: ${champName} campeão da Série A!`,
          subtitle: `Acesso: ${promotedNames} • Rebaixados: ${relegatedNames}`,
          read: false,
          actionRoute: '/game/standings',
        })

        // Award trophies
        const awardTrophy = (clubId: string, compId: string, compTitle: string) => {
          const club = clubsById.get(clubId)
          if (!club) return
          const currentTrophies = club.trophies ? [...club.trophies] : []
          currentTrophies.push({
            id: `trophy_${compId}_${snapshot.year}`,
            competitionId: compId,
            name: compTitle,
            year: snapshot.year,
          })
          const updatedClub: Club = { ...club, trophies: currentTrophies }
          clubsById.set(clubId, updatedClub)
          const existingIdx = updatedClubsList.findIndex((c) => c.id === clubId)
          if (existingIdx >= 0) {
            updatedClubsList[existingIdx] = updatedClub
          } else {
            updatedClubsList.push(updatedClub)
          }
        }

        if (promoRel.championId) {
          awardTrophy(promoRel.championId, 'br-serie-a', 'Campeonato Brasileiro Série A')
        }
        if (standingsB[0]?.clubId) {
          awardTrophy(standingsB[0].clubId, 'br-serie-b', 'Campeonato Brasileiro Série B')
        }
        const cupCompFound = competitions.find((c) => c.id === 'br-copa')
        if (cupCompFound?.championId) {
          awardTrophy(cupCompFound.championId, 'br-copa', 'Copa do Brasil')
        }

        // Season awards gala news
        const allPlayersMap = new Map(allPlayers.map((p) => [p.id, p]))
        const topScorerPlayer = snapshot.summary.topScorerId
          ? allPlayersMap.get(snapshot.summary.topScorerId)
          : null
        const topAssisterPlayer = snapshot.summary.topAssistsId
          ? allPlayersMap.get(snapshot.summary.topAssistsId)
          : null
        const mvpPlayer = snapshot.summary.mvpId
          ? allPlayersMap.get(snapshot.summary.mvpId)
          : null

        const scorerClub = topScorerPlayer?.clubId
          ? (clubsById.get(topScorerPlayer.clubId)?.shortName ?? '')
          : ''
        const assisterClub = topAssisterPlayer?.clubId
          ? (clubsById.get(topAssisterPlayer.clubId)?.shortName ?? '')
          : ''
        const mvpClub = mvpPlayer?.clubId
          ? (clubsById.get(mvpPlayer.clubId)?.shortName ?? '')
          : ''

        seasonInbox.push({
          id: `inbox_awards_${nextYear}`,
          clubId: save.playerClubId,
          date: nextStartIso,
          category: 'competition',
          title: `🏆 Gala de Premiações da Temporada ${snapshot.year}!`,
          subtitle: `Craque do Ano: ${mvpPlayer?.name ?? '—'} • Chuteira de Ouro: ${topScorerPlayer?.name ?? '—'}`,
          body:
            `A temporada ${snapshot.year} foi concluída com chave de ouro! Confira os grandes destaques individuais do ano:\n\n` +
            `🥇 Craque do Campeonato (Bola de Ouro): ${mvpPlayer?.name ?? '—'}${mvpClub ? ` (${mvpClub})` : ''}\n` +
            `⚽ Chuteira de Ouro (Artilheiro): ${topScorerPlayer?.name ?? '—'}${scorerClub ? ` (${scorerClub})` : ''}\n` +
            `🎯 Garçom do Ano (Mais Assistências): ${topAssisterPlayer?.name ?? '—'}${assisterClub ? ` (${assisterClub})` : ''}\n\n` +
            `Parabéns aos atletas pelo excelente desempenho!`,
          read: false,
          actionRoute: '/game/history',
        })
      }

      const nextCompetitions: Competition[] = []
      const nextMatches: Match[] = []
      const leagueComps = competitions.filter((c) => c.type === 'league')
      for (const lg of leagueComps) {
        const updatedClubIds = clubIdsOverride.get(lg.id) ?? lg.clubIds
        const { competition: nextComp, matches: lgMatches } = createNextSeasonCompetition(
          { ...lg, clubIds: updatedClubIds },
          nextYear,
          nextStartDate,
        )
        nextCompetitions.push(nextComp)
        nextMatches.push(...lgMatches)
      }

      const cupComp = competitions.find((c) => c.id === 'br-copa')
      if (cupComp) {
        const cupStart = new Date(nextStartDate)
        cupStart.setDate(cupStart.getDate() + 3)
        const brazilClubIds = allClubs
          .filter(
            (c) =>
              c.countryCode === 'BRA' ||
              (c as Club & { competitionId?: string }).competitionId === 'br-serie-a' ||
              (c as Club & { competitionId?: string }).competitionId === 'br-serie-b',
          )
          .sort((a, b) => b.reputation - a.reputation)
          .map((c) => c.id)
        const cupDraw = generateCupDraw(
          brazilClubIds.length >= 2 ? brazilClubIds : cupComp.clubIds,
          cupStart,
          nextYear * 100 + 1,
          1,
          cupComp.id,
        )
        const cupRest = { ...cupComp }
        delete cupRest.championId
        nextCompetitions.push({
          ...cupRest,
          seasonId: String(nextYear),
          clubIds: brazilClubIds.length >= 2 ? brazilClubIds : cupComp.clubIds,
          rounds: [cupDraw.round],
        })
        nextMatches.push(...cupDraw.matches)
      }

      const playerClub = await db.clubs.get(save.playerClubId)
      const existingYouth = await db.youth_players
        .where('clubId')
        .equals(save.playerClubId)
        .toArray()
      const slots = Math.max(0, 12 - existingYouth.length)
      const newYouth =
        slots > 0
          ? generateYouthIntake(
              save.playerClubId,
              playerClub?.youthAcademy.level ?? 1,
              hashSeed(`${save.id}:${save.playerClubId}:youth:${nextYear}`),
            ).slice(0, slots)
          : []

      await db.transaction(
        'rw',
        [db.players, db.clubs, db.competitions, db.matches, db.youth_players, db.inbox_messages],
        async () => {
          await db.players.bulkPut(rolledPlayers)
          if (updatedClubsList.length > 0) {
            await db.clubs.bulkPut(updatedClubsList)
          }
          await db.competitions.bulkPut(nextCompetitions)
          await db.matches.bulkPut(nextMatches)
          if (newYouth.length > 0) {
            await db.youth_players.bulkPut(newYouth)
          }
          if (seasonInbox.length > 0 && db.inbox_messages) {
            await db.inbox_messages.bulkPut(seasonInbox)
          }
        },
      )

      const updatedSeasons = [...save.seasons, snapshot]
      const updatedSave: Save = {
        ...save,
        currentDate: nextStartIso,
        updatedAt: new Date().toISOString(),
        seasons: updatedSeasons,
      }
      await savesRepo.update(save.id, {
        currentDate: updatedSave.currentDate,
        updatedAt: updatedSave.updatedAt,
        seasons: updatedSeasons,
      })
      saveStore.currentSave = updatedSave
      await loadMatches()
      return snapshot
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
    loadMatches,
    advanceWeek,
    advanceToNextSeason,
    completeLiveMatch,
  }
})
