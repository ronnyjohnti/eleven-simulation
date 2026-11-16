import type {
  Club,
  Competition,
  InboxMessage,
  Match,
  Player,
  Save,
  SeasonSnapshot,
} from '@eleven/shared-types'
import {
  buildSeasonSnapshot,
  createNextSeasonCompetition,
  rolloverPlayersForNewSeason,
} from './rollover'
import { applyPromotionRelegation } from '../competition/season'
import { calculateStandings } from '../competition/standings'
import { generateCupDraw } from '../competition/cup'
import { generateYouthIntake } from '../youth/academy'
import { hashSeed } from '../transfer/dates'
import { MAX_YOUTH_PLAYERS } from '../constants'

export interface SeasonRolloverSnapshot {
  saveId: string
  playerClubId: string
  currentDate: string // ISO date
  careerMode?: Save['careerMode']
  activeCompetition: Competition
  competitions: Competition[]
  clubs: Club[]
  players: Player[]
  matches: Match[]
  existingYouthCount: number
}

export interface SeasonRolloverPatch {
  nextYear: number
  nextStartDate: string
  seasonSnapshot: SeasonSnapshot
  rolledPlayers: Player[]
  updatedClubs: Club[]
  nextCompetitions: Competition[]
  nextMatches: Match[]
  newYouth: Player[]
  seasonInbox: InboxMessage[]
}

/**
 * Pure season rollover planner (Functional Core).
 * Computes snapshot stats, promotion/relegation, player rollover, youth intake,
 * cup draw, and next season calendar fixtures.
 */
export function planSeasonRollover(snapshot: SeasonRolloverSnapshot): SeasonRolloverPatch {
  const compMatches = snapshot.matches.filter(
    (m) => m.competitionId === snapshot.activeCompetition.id,
  )

  const seasonSnapshot = buildSeasonSnapshot(
    snapshot.activeCompetition,
    compMatches,
    snapshot.players,
    snapshot.currentDate,
  )

  const nextYear = seasonSnapshot.year + 1
  const nextStartDate = new Date(Date.UTC(nextYear, 0, 5)).toISOString()

  const rolledPlayers = rolloverPlayersForNewSeason(
    snapshot.players,
    compMatches,
    snapshot.activeCompetition.seasonId,
    nextStartDate,
  )

  const clubsById = new Map(snapshot.clubs.map((c) => [c.id, { ...c }]))
  const updatedClubsList: Club[] = []
  const clubIdsOverride = new Map<string, string[]>()
  const seasonInbox: InboxMessage[] = []

  // Dynamic promotion & relegation between tier 1 and tier 2 leagues
  const leagues = snapshot.competitions.filter((c) => c.type === 'league')
  const tier1 =
    leagues.find((l) => (l.rules.relegationSpots ?? 0) > 0 && !(l.rules.promotionSpots ?? 0)) ??
    leagues.find((l) => l.id === 'br-serie-a')
  const tier2 =
    leagues.find((l) => (l.rules.promotionSpots ?? 0) > 0 && l.id !== tier1?.id) ??
    leagues.find((l) => l.id === 'br-serie-b')

  if (tier1 && tier2) {
    const matchesA = snapshot.matches.filter((m) => m.competitionId === tier1.id)
    const matchesB = snapshot.matches.filter((m) => m.competitionId === tier2.id)

    const standingsA = calculateStandings(matchesA, tier1.clubIds, tier1.rules.pointsForWin)
    const standingsB = calculateStandings(matchesB, tier2.clubIds, tier2.rules.pointsForWin)

    const promoRel = applyPromotionRelegation(
      standingsA,
      standingsB,
      tier1.rules.relegationSpots || 4,
      tier2.rules.promotionSpots || 4,
    )
    clubIdsOverride.set(tier1.id, promoRel.nextSerieAClubIds)
    clubIdsOverride.set(tier2.id, promoRel.nextSerieBClubIds)

    const promotedSet = new Set(promoRel.promotedIds)
    const relegatedSet = new Set(promoRel.relegatedIds)

    for (const [clubId, c] of clubsById.entries()) {
      if (promotedSet.has(clubId)) {
        const promotedClub: Club = { ...c, competitionId: tier1.id }
        clubsById.set(clubId, promotedClub)
        updatedClubsList.push(promotedClub)
      } else if (relegatedSet.has(clubId)) {
        const relegatedClub: Club = { ...c, competitionId: tier2.id }
        clubsById.set(clubId, relegatedClub)
        updatedClubsList.push(relegatedClub)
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
      clubId: snapshot.playerClubId,
      date: nextStartDate,
      category: 'competition',
      title: `Fim da Temporada ${seasonSnapshot.year}: ${champName} campeão de ${tier1.name}!`,
      subtitle: `Acesso: ${promotedNames} • Rebaixados: ${relegatedNames}`,
      read: false,
      actionRoute: '/game/standings',
    })

    // Award trophies ensuring promoted clubs retain their updated competitionId
    const awardTrophy = (clubId: string, compId: string, compTitle: string) => {
      const existingIdx = updatedClubsList.findIndex((c) => c.id === clubId)
      const baseClub = existingIdx >= 0 ? updatedClubsList[existingIdx]! : clubsById.get(clubId)
      if (!baseClub) return

      const currentTrophies = baseClub.trophies ? [...baseClub.trophies] : []
      currentTrophies.push({
        id: `trophy_${compId}_${seasonSnapshot.year}`,
        competitionId: compId,
        name: compTitle,
        year: seasonSnapshot.year,
      })
      const updatedClub: Club = { ...baseClub, trophies: currentTrophies }
      clubsById.set(clubId, updatedClub)
      if (existingIdx >= 0) {
        updatedClubsList[existingIdx] = updatedClub
      } else {
        updatedClubsList.push(updatedClub)
      }
    }

    if (promoRel.championId) {
      awardTrophy(promoRel.championId, tier1.id, tier1.name)
    }
    if (standingsB[0]?.clubId) {
      awardTrophy(standingsB[0].clubId, tier2.id, tier2.name)
    }
    const cupCompFound = snapshot.competitions.find((c) => c.type === 'cup' && c.championId)
    if (cupCompFound?.championId) {
      awardTrophy(cupCompFound.championId, cupCompFound.id, cupCompFound.name)
    }

    // Season awards gala news
    const allPlayersMap = new Map(snapshot.players.map((p) => [p.id, p]))
    const topScorerPlayer = seasonSnapshot.summary.topScorerId
      ? allPlayersMap.get(seasonSnapshot.summary.topScorerId)
      : null
    const topAssisterPlayer = seasonSnapshot.summary.topAssistsId
      ? allPlayersMap.get(seasonSnapshot.summary.topAssistsId)
      : null
    const mvpPlayer = seasonSnapshot.summary.mvpId
      ? allPlayersMap.get(seasonSnapshot.summary.mvpId)
      : null

    const scorerClub = topScorerPlayer?.clubId
      ? (clubsById.get(topScorerPlayer.clubId)?.shortName ?? '')
      : ''
    const assisterClub = topAssisterPlayer?.clubId
      ? (clubsById.get(topAssisterPlayer.clubId)?.shortName ?? '')
      : ''
    const mvpClub = mvpPlayer?.clubId ? (clubsById.get(mvpPlayer.clubId)?.shortName ?? '') : ''

    seasonInbox.push({
      id: `inbox_awards_${nextYear}`,
      clubId: snapshot.playerClubId,
      date: nextStartDate,
      category: 'competition',
      title: `🏆 Gala de Premiações da Temporada ${seasonSnapshot.year}!`,
      subtitle: `Craque do Ano: ${mvpPlayer?.name ?? '—'} • Chuteira de Ouro: ${topScorerPlayer?.name ?? '—'}`,
      body:
        `A temporada ${seasonSnapshot.year} foi concluída com chave de ouro! Confira os grandes destaques individuais do ano:\n\n` +
        `🥇 Craque do Campeonato (Bola de Ouro): ${mvpPlayer?.name ?? '—'}${mvpClub ? ` (${mvpClub})` : ''}\n` +
        `⚽ Chuteira de Ouro (Artilheiro): ${topScorerPlayer?.name ?? '—'}${scorerClub ? ` (${scorerClub})` : ''}\n` +
        `🎯 Garçom do Ano (Mais Assistências): ${topAssisterPlayer?.name ?? '—'}${assisterClub ? ` (${assisterClub})` : ''}\n\n` +
        `Parabéns aos atletas pelo excelente desempenho!`,
      read: false,
      actionRoute: '/game/history',
    })
  }

  // Generate next season league competitions and fixtures
  const nextCompetitions: Competition[] = []
  const nextMatches: Match[] = []
  const leagueComps = snapshot.competitions.filter((c) => c.type === 'league')
  for (const lg of leagueComps) {
    const updatedClubIds = clubIdsOverride.get(lg.id) ?? lg.clubIds
    const { competition: nextComp, matches: lgMatches } = createNextSeasonCompetition(
      { ...lg, clubIds: updatedClubIds },
      nextYear,
      new Date(nextStartDate),
    )
    nextCompetitions.push(nextComp)
    nextMatches.push(...lgMatches)
  }

  // Generate next season cup competition and draw
  const cupComp = snapshot.competitions.find((c) => c.type === 'cup')
  if (cupComp) {
    const cupStart = new Date(nextStartDate)
    cupStart.setUTCDate(cupStart.getUTCDate() + 3)
    const relevantClubIds = snapshot.clubs
      .filter(
        (c) =>
          (c.countryCode && c.countryCode === cupComp.country) ||
          c.competitionId === 'br-serie-a' ||
          c.competitionId === 'br-serie-b',
      )
      .sort((a, b) => b.reputation - a.reputation)
      .map((c) => c.id)

    const cupDraw = generateCupDraw(
      relevantClubIds.length >= 2 ? relevantClubIds : cupComp.clubIds,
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
      clubIds: relevantClubIds.length >= 2 ? relevantClubIds : cupComp.clubIds,
      rounds: [cupDraw.round],
    })
    nextMatches.push(...cupDraw.matches)
  }

  // Generate youth intake
  const playerClub = clubsById.get(snapshot.playerClubId)
  const slots = Math.max(0, MAX_YOUTH_PLAYERS - snapshot.existingYouthCount)
  const newYouth =
    slots > 0
      ? generateYouthIntake(
          snapshot.playerClubId,
          playerClub?.youthAcademy.level ?? 1,
          hashSeed(`${snapshot.saveId}:${snapshot.playerClubId}:youth:${nextYear}`),
        ).slice(0, slots)
      : []

  return {
    nextYear,
    nextStartDate,
    seasonSnapshot,
    rolledPlayers,
    updatedClubs: updatedClubsList,
    nextCompetitions,
    nextMatches,
    newYouth,
    seasonInbox,
  }
}
