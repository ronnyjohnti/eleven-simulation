import type {
  Club,
  Competition,
  InboxMessage,
  Match,
  MatchStats,
  Player,
  Save,
  TacticalSetup,
  TransferObligation,
  TransferOffer,
  TransferRecord,
} from '@eleven/shared-types'
import { applyWeeklyRecovery, applyWeeklyTraining, type TrainingPlan } from '../training'
import {
  calculateWeeklyFinances,
  homeMatchesPerWeek,
  withOperatingRevenue,
} from '../finance/calculator'
import { processTransferObligationsForDate } from '../transfer/obligations'
import { processExpiredLoans } from '../transfer/contracts'
import { generateAIOffers } from '../transfer/ai-market'
import { simulateMatch, type TeamMatchInput } from '../match/simulator'
import { getDisciplineRules, getMatchSuspensions } from '../competition/discipline'
import { applyMatchConsequences } from '../match/consequences'
import { createTeamMatchInput } from '../match/tactics'
import { advanceCupRound } from '../competition/cup'
import { calculateStandings } from '../competition/standings'
import { generateWeeklyDilemma } from './events'
import { advanceDateByDaysUtc } from '../utils/date'
import { hashSeed } from '../transfer/dates'
import { MAX_FINANCE_ENTRIES_HISTORY } from '../constants'

export interface WeekSnapshot {
  saveId: string
  playerClubId: string
  currentDate: string // ISO date
  careerMode?: Save['careerMode']
  matches: Match[]
  competitions: Competition[]
  clubs: Club[]
  players: Player[]
  trainingPlan?: TrainingPlan
  savedTactics?: TacticalSetup | null
  transferOffers: TransferOffer[]
  transferObligations: TransferObligation[]
}

export interface WeekPatch {
  nextDate: string
  completedMatches: Match[]
  newMatches: Match[]
  liveMatch?: Match
  userMatchId?: string
  updatedPlayers: Player[]
  updatedClubs: Club[]
  updatedCompetitions: Competition[]
  transferOffersToPut: TransferOffer[]
  transferObligationsToPut: TransferObligation[]
  transfersToPut: TransferRecord[]
  inboxMessages: InboxMessage[]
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

function transferOfferSeed(saveId: string, weekDate: string): number {
  let seed = 0
  for (const character of `${saveId}:${weekDate}`) {
    seed = Math.imul(seed ^ character.charCodeAt(0), 16777619)
  }
  return seed >>> 0
}

/**
 * Pure weekly simulation planner (Functional Core).
 * Takes a snapshot of all state before advancing, simulates training, matches,
 * finances, loans, offers, cup rounds, and dilemma events, and returns
 * a complete patch of all changes ready to be persisted atomically.
 */
export function planWeek(snapshot: WeekSnapshot): WeekPatch {
  const nextDate = advanceDateByDaysUtc(snapshot.currentDate, 7)
  const nextDateTime = new Date(nextDate).getTime()

  // 1. Identify scheduled matches due to be played in this window
  const matchesToSimulate = snapshot.matches.filter((match) => {
    if (match.status !== 'scheduled') return false
    return new Date(match.date).getTime() < nextDateTime
  })

  // 2. Weekly recovery for everyone, then training for the user club
  const trainingPlan: TrainingPlan = snapshot.trainingPlan ?? {
    focus: 'physical',
    intensity: 50,
    clubId: snapshot.playerClubId,
    weekId: 'recurring',
  }
  const recoveredPlayers = applyWeeklyRecovery(snapshot.players)
  const userClubPlayers = recoveredPlayers.filter((p) => p.clubId === snapshot.playerClubId)
  const trainedPlayers = applyWeeklyTraining(userClubPlayers, trainingPlan)
  const trainedMap = new Map(trainedPlayers.map((p) => [p.id, p]))

  // Mutable player map for folding match consequences
  const currentPlayersById = new Map<string, Player>(
    recoveredPlayers.map((p) => [p.id, trainedMap.get(p.id) ?? p]),
  )

  // 3. Weekly Finances
  const homeMatchClubIds = new Set(
    matchesToSimulate.map((m) => m.homeClubId ?? m.homeClub?.id ?? ''),
  )

  const playersByClub = new Map<string, Player[]>()
  for (const player of currentPlayersById.values()) {
    if (!player.clubId) continue
    const list = playersByClub.get(player.clubId) ?? []
    list.push(player)
    playersByClub.set(player.clubId, list)
  }

  const updatedClubsList = snapshot.clubs.map((snapshotClub) => {
    const clubPlayers = playersByClub.get(snapshotClub.id) ?? []
    const club =
      snapshotClub.finances.operatingRevenue === undefined
        ? withOperatingRevenue(
            snapshotClub,
            clubPlayers,
            homeMatchesPerWeek(snapshotClub.id, snapshot.matches, snapshot.currentDate),
          )
        : snapshotClub
    const financeResult = calculateWeeklyFinances(club, clubPlayers, {
      date: nextDate,
      homeMatch: homeMatchClubIds.has(club.id),
    })

    const revenues = [
      ...club.finances.revenues,
      ...(financeResult.breakdown.sponsorshipRevenue > 0
        ? [
            {
              amount: financeResult.breakdown.sponsorshipRevenue,
              category: 'Patrocínio',
              description: 'Receita semanal de patrocínio',
              date: nextDate,
            },
          ]
        : []),
      ...(financeResult.breakdown.operatingRevenue > 0
        ? [
            {
              amount: financeResult.breakdown.operatingRevenue,
              category: 'Receitas fixas',
              description: 'Direitos de TV, sócios e produtos',
              date: nextDate,
            },
          ]
        : []),
      ...(financeResult.breakdown.ticketRevenue > 0
        ? [
            {
              amount: financeResult.breakdown.ticketRevenue,
              category: 'Ingressos',
              description: 'Receita de jogo em casa',
              date: nextDate,
            },
          ]
        : []),
    ].slice(-MAX_FINANCE_ENTRIES_HISTORY)

    const expenses = [
      ...club.finances.expenses,
      ...(financeResult.breakdown.wages > 0
        ? [
            {
              amount: financeResult.breakdown.wages,
              category: 'Salários',
              description: 'Folha salarial semanal',
              date: nextDate,
            },
          ]
        : []),
      ...(financeResult.breakdown.debtInterest > 0
        ? [
            {
              amount: financeResult.breakdown.debtInterest,
              category: 'Juros',
              description: 'Juros semanais de dívidas',
              date: nextDate,
            },
          ]
        : []),
    ].slice(-MAX_FINANCE_ENTRIES_HISTORY)

    return {
      ...club,
      finances: {
        ...club.finances,
        balance: financeResult.balance,
        weeklyWage: financeResult.weeklyWages,
        revenues,
        expenses,
      },
    }
  })

  const currentClubsById = new Map<string, Club>(updatedClubsList.map((c) => [c.id, c]))

  // 4. Transfer Obligations
  const obligationResult = processTransferObligationsForDate({
    obligations: snapshot.transferObligations,
    clubs: Array.from(currentClubsById.values()),
    currentDate: nextDate,
    playerClubId: snapshot.playerClubId,
    careerMode: snapshot.careerMode ?? 'manager',
  })
  for (const c of obligationResult.clubs) {
    currentClubsById.set(c.id, c)
  }

  // 5. Expired Loan Deals
  const acceptedOffers = snapshot.transferOffers.filter(
    (offer) => offer.status === 'accepted' && offer.type === 'loan' && offer.loan,
  )
  const activeLoans = acceptedOffers.map((offer) => offer.loan!)
  const loanResult = processExpiredLoans(
    activeLoans,
    Array.from(currentPlayersById.values()),
    Array.from(currentClubsById.values()),
    nextDate,
  )
  for (const p of loanResult.players) {
    currentPlayersById.set(p.id, p)
  }
  for (const c of loanResult.clubs) {
    currentClubsById.set(c.id, c)
  }

  const inboxMessages: InboxMessage[] = []
  if (loanResult.returnedLoanIds.length > 0) {
    inboxMessages.push({
      id: `loan_return_${nextDate.slice(0, 10)}_${loanResult.returnedLoanIds.length}`,
      clubId: snapshot.playerClubId,
      date: nextDate,
      category: 'transfer',
      title: 'Retorno de empréstimo',
      subtitle: `${loanResult.returnedLoanIds.length} retorno(s) concluído(s)`,
      body: `${loanResult.returnedLoanIds.length} jogador(es) concluíram o período de empréstimo e retornaram ao clube de origem.`,
      read: false,
    })
  }

  // 6. Scheduled Offers & Expirations
  const transferOffersToPut: TransferOffer[] = []
  for (const offer of snapshot.transferOffers) {
    if (offer.status === 'pending' && offer.responseDeadline) {
      if (nextDateTime > new Date(offer.responseDeadline).getTime()) {
        const expiredOffer: TransferOffer = {
          ...offer,
          status: 'rejected',
          responseReason:
            'Proposta cancelada: o clube comprador perdeu a paciência devido à demora na resposta.',
        }
        transferOffersToPut.push(expiredOffer)
        if (offer.toClubId === snapshot.playerClubId) {
          inboxMessages.push({
            id: `inbox_offer_expired_${offer.id}`,
            clubId: offer.toClubId,
            date: nextDate,
            category: 'transfer',
            title: 'Proposta Expirada',
            subtitle:
              'O clube comprador retirou a proposta por falta de resposta dentro do prazo de paciência.',
            read: false,
            actionRoute: '/game/transfers',
          })
        }
        continue
      }
    }

    if (
      (offer.status === 'pending' || offer.status === 'countered') &&
      offer.responseScheduledDate &&
      nextDateTime >= new Date(offer.responseScheduledDate).getTime()
    ) {
      const player = currentPlayersById.get(offer.playerId)
      const buyer = currentClubsById.get(offer.fromClubId)
      if (player && buyer && offer.status === 'countered') {
        const maxBudget = Math.min(buyer.finances.balance, buyer.finances.transferBudget)
        const accepted = offer.fee <= maxBudget && offer.fee <= player.value * 1.6
        const updated: TransferOffer = {
          ...offer,
          status: accepted ? 'accepted' : 'rejected',
          responseReason: accepted
            ? `O ${buyer.name} aceitou sua contraproposta de R$ ${(offer.fee / 1_000_000).toFixed(1)}M!`
            : `O ${buyer.name} considerou os termos da contraproposta incompatíveis com seu orçamento.`,
        }
        delete updated.responseScheduledDate
        transferOffersToPut.push(updated)
      }
    }
  }

  // 7. AI Generated Transfer Offers
  const existingOfferIds = new Set(snapshot.transferOffers.map((o) => o.id))
  for (const o of transferOffersToPut) existingOfferIds.add(o.id)

  const weeklyOffers = generateAIOffers(
    Array.from(currentClubsById.values()),
    Array.from(currentPlayersById.values()),
    transferOfferSeed(snapshot.saveId, nextDate),
    nextDate,
    snapshot.playerClubId,
  ).filter((o) => !existingOfferIds.has(o.id))

  for (const offer of weeklyOffers) {
    transferOffersToPut.push(offer)
    if (offer.toClubId === snapshot.playerClubId || offer.fromClubId === snapshot.playerClubId) {
      const targetPlayer = currentPlayersById.get(offer.playerId)
      const fromName = currentClubsById.get(offer.fromClubId)?.shortName ?? offer.fromClubId
      const toName = currentClubsById.get(offer.toClubId)?.shortName ?? offer.toClubId
      inboxMessages.push({
        id: `inbox_offer_${offer.id}`,
        clubId: snapshot.playerClubId,
        date: nextDate,
        category: 'transfer',
        title: `Proposta por ${targetPlayer?.displayName ?? targetPlayer?.name ?? offer.playerId}`,
        subtitle: `${fromName} → ${toName} • € ${(offer.fee / 1_000_000).toFixed(2)}M`,
        read: false,
        actionRoute: '/game/transfers',
      })
    }
  }

  // 8. Match Simulation & Consequences Fold
  const userMatch = matchesToSimulate
    .filter((m) => {
      const hId = m.homeClubId ?? m.homeClub?.id
      const aId = m.awayClubId ?? m.awayClub?.id
      return hId === snapshot.playerClubId || aId === snapshot.playerClubId
    })
    .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())[0]

  const matchesToSimulateInBackground = matchesToSimulate
    .filter((m) => m.id !== userMatch?.id)
    .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())

  const completedMatches: Match[] = []
  const competitionById = new Map(snapshot.competitions.map((comp) => [comp.id, { ...comp }]))

  for (const match of matchesToSimulateInBackground) {
    const homeClubId = match.homeClubId ?? match.homeClub?.id ?? ''
    const awayClubId = match.awayClubId ?? match.awayClub?.id ?? ''

    const homeRoster = Array.from(currentPlayersById.values()).filter(
      (p) => p.clubId === homeClubId,
    )
    const awayRoster = Array.from(currentPlayersById.values()).filter(
      (p) => p.clubId === awayClubId,
    )

    const homeInput: TeamMatchInput = createTeamMatchInput(
      homeClubId,
      homeRoster,
      match.competitionId,
    )
    const awayInput: TeamMatchInput = createTeamMatchInput(
      awayClubId,
      awayRoster,
      match.competitionId,
    )

    const result = simulateMatch(homeInput, awayInput, match.seed)
    const competition = competitionById.get(match.competitionId)
    const completedMatch: Match = {
      ...match,
      homeClubId,
      awayClubId,
      status: 'simulated',
      ...result,
      suspensions: getMatchSuspensions(
        { ...match, events: result.events },
        result.playerPerformances,
        [...homeRoster, ...awayRoster],
        getDisciplineRules(match.competitionId, competition),
      ),
    }
    delete completedMatch.liveState
    completedMatches.push(completedMatch)

    // FOLD consequences into currentPlayersById so next matches see updated fitness/history
    const seasonId = competition?.seasonId ?? new Date(match.date).getUTCFullYear().toString()
    const matchPlayers = [...homeRoster, ...awayRoster]
    const updatedMatchPlayers = applyMatchConsequences(
      match,
      result,
      matchPlayers,
      seasonId,
      competition,
    )
    for (const player of updatedMatchPlayers) {
      currentPlayersById.set(player.id, player)
    }
  }

  // 9. Prepare User Live Match if present
  let liveMatch: Match | undefined
  if (userMatch) {
    const homeClubId = userMatch.homeClubId ?? userMatch.homeClub?.id ?? ''
    const awayClubId = userMatch.awayClubId ?? userMatch.awayClub?.id ?? ''
    const homeRoster = Array.from(currentPlayersById.values()).filter(
      (p) => p.clubId === homeClubId,
    )
    const awayRoster = Array.from(currentPlayersById.values()).filter(
      (p) => p.clubId === awayClubId,
    )

    const homeInput = createTeamMatchInput(
      homeClubId,
      homeRoster,
      userMatch.competitionId,
      homeClubId === snapshot.playerClubId ? (snapshot.savedTactics ?? undefined) : undefined,
    )
    const awayInput = createTeamMatchInput(
      awayClubId,
      awayRoster,
      userMatch.competitionId,
      awayClubId === snapshot.playerClubId ? (snapshot.savedTactics ?? undefined) : undefined,
    )

    const scheduledMatch = { ...userMatch }
    delete scheduledMatch.result
    liveMatch = {
      ...scheduledMatch,
      homeClubId,
      awayClubId,
      status: 'live',
      events: [],
      tactics: { home: homeInput.tactics, away: awayInput.tactics },
      stats: emptyMatchStats(),
    }
  }

  // 10. Cup Competitions Progression
  const newMatches: Match[] = []
  const cupCompetitions = Array.from(competitionById.values()).filter(
    (c) => c.type === 'cup' && !c.championId,
  )

  const allMatchesByComp = new Map<string, Match[]>()
  for (const m of [...snapshot.matches, ...completedMatches]) {
    const list = allMatchesByComp.get(m.competitionId) ?? []
    list.push(m)
    allMatchesByComp.set(m.competitionId, list)
  }

  for (const cup of cupCompetitions) {
    const cupMatches = allMatchesByComp.get(cup.id) ?? []
    const nextCupDate = new Date(nextDate)
    nextCupDate.setUTCDate(nextCupDate.getUTCDate() + 14)

    const adv = advanceCupRound(
      cup,
      cupMatches,
      nextCupDate,
      hashSeed(`${snapshot.saveId}:${cup.id}:${cup.rounds.length}`),
    )

    if (!adv.ready) continue

    if (adv.updatedMatches && adv.updatedMatches.length > 0) {
      for (const m of adv.updatedMatches) {
        const idx = completedMatches.findIndex((cm) => cm.id === m.id)
        if (idx >= 0) completedMatches[idx] = m
        else completedMatches.push(m)
      }
    }

    if (adv.finished && adv.championId) {
      const updatedCup = { ...cup, championId: adv.championId }
      competitionById.set(cup.id, updatedCup)
      const champName = currentClubsById.get(adv.championId)?.name ?? adv.championId
      inboxMessages.push({
        id: `inbox_cup_champ_${cup.id}_${cup.seasonId}`,
        clubId: snapshot.playerClubId,
        date: nextDate,
        category: 'competition',
        title: `${cup.name}: ${champName} é campeão!`,
        subtitle: `Temporada ${cup.seasonId} encerrada`,
        read: false,
        actionRoute: '/game/competitions',
      })
    } else if (adv.round && adv.newMatches) {
      const updatedCup = { ...cup, rounds: [...cup.rounds, adv.round] }
      competitionById.set(cup.id, updatedCup)
      newMatches.push(...adv.newMatches)

      const userTie = adv.newMatches.find((m) => {
        const h = m.homeClubId ?? m.homeClub?.id
        const a = m.awayClubId ?? m.awayClub?.id
        return h === snapshot.playerClubId || a === snapshot.playerClubId
      })
      const userTieHome = userTie?.homeClubId ?? userTie?.homeClub?.id
      const userTieAway = userTie?.awayClubId ?? userTie?.awayClub?.id
      const opponentId = userTie
        ? userTieHome === snapshot.playerClubId
          ? userTieAway
          : userTieHome
        : null
      const opponentName = opponentId
        ? (currentClubsById.get(opponentId)?.name ?? opponentId)
        : null
      const isHome = userTieHome === snapshot.playerClubId
      const playerClubName =
        currentClubsById.get(snapshot.playerClubId)?.name ?? snapshot.playerClubId
      const formattedDate = new Date(userTie?.date ?? nextDate).toLocaleDateString([], {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
      })

      const matchupsList = adv.newMatches
        .map((m) => {
          const hId = m.homeClubId ?? m.homeClub?.id ?? ''
          const aId = m.awayClubId ?? m.awayClub?.id ?? ''
          const h = currentClubsById.get(hId)?.name ?? hId
          const a = currentClubsById.get(aId)?.name ?? aId
          const isUserMatch = hId === snapshot.playerClubId || aId === snapshot.playerClubId
          return `${isUserMatch ? '⭐ ' : '• '}${h} vs ${a}`
        })
        .join('\n')

      const bodyText = [
        `A diretoria de competições oficializou o sorteio dos confrontos da Fase ${adv.round.number} da ${cup.name}.`,
        '',
        userTie
          ? `CONFRONTO DO SEU CLUBE:\n${playerClubName} vs ${opponentName}\nMando: ${isHome ? 'Em casa (Mandante)' : 'Fora de casa (Visitante)'} • Data: ${formattedDate}`
          : 'Seu clube não disputa partidas nesta fase ou já está classificado para a etapa seguinte.',
        '',
        `TODOS OS CONFRONTOS SORTEADOS (${adv.newMatches.length} jogos):`,
        matchupsList,
        '',
        'Acesse a tela de Competições para conferir o chaveamento completo do torneio.',
      ].join('\n')

      inboxMessages.push({
        id: `inbox_cup_draw_${cup.id}_r${adv.round.number}`,
        clubId: snapshot.playerClubId,
        date: nextDate,
        category: 'competition',
        title: `${cup.name}: Fase ${adv.round.number} sorteada`,
        subtitle: opponentName
          ? `Seu confronto: vs ${opponentName} (${adv.newMatches.length} jogos)`
          : `${adv.newMatches.length} confrontos definidos no mata-mata`,
        body: bodyText,
        read: false,
        actionRoute: '/game/competitions',
      })
    }
  }

  // 11. Standings Recalculation for leagues with completed matches
  const affectedCompetitionIds = new Set(completedMatches.map((m) => m.competitionId))
  for (const competitionId of affectedCompetitionIds) {
    const comp = competitionById.get(competitionId)
    if (!comp || comp.type !== 'league') continue

    // Aggregate all matches for this competition
    const existingMatches = snapshot.matches.filter(
      (m) =>
        m.competitionId === competitionId &&
        m.status === 'simulated' &&
        !completedMatches.some((cm) => cm.id === m.id),
    )
    const compMatches = [
      ...existingMatches,
      ...completedMatches.filter((m) => m.competitionId === competitionId),
    ]

    competitionById.set(competitionId, {
      ...comp,
      standings: calculateStandings(compMatches, comp.clubIds, comp.rules.pointsForWin),
    })
  }

  // 12. Weekly Dilemma (press conference or locker room)
  const squadPlayers = Array.from(currentPlayersById.values()).filter(
    (p) => p.clubId === snapshot.playerClubId,
  )
  const dilemma = generateWeeklyDilemma(
    snapshot.saveId,
    snapshot.playerClubId,
    nextDate,
    squadPlayers,
  )
  if (dilemma) {
    inboxMessages.push(dilemma)
  }

  return {
    nextDate,
    completedMatches,
    newMatches,
    ...(liveMatch ? { liveMatch } : {}),
    ...(userMatch ? { userMatchId: userMatch.id } : {}),
    updatedPlayers: Array.from(currentPlayersById.values()),
    updatedClubs: Array.from(currentClubsById.values()),
    updatedCompetitions: Array.from(competitionById.values()),
    transferOffersToPut,
    transferObligationsToPut: obligationResult.obligations,
    transfersToPut: loanResult.records,
    inboxMessages,
  }
}
