import type { Competition, Match, Player } from '@eleven/shared-types'
import { getDisciplineRules, updateDiscipline } from '../competition/discipline'
import { withMarketValue } from '../transfer/valuation'
import { addRecentMatch, calculateMatchRating } from './form'
import type { SimulationResult } from './simulator'

/**
 * Applies the consequences of a match (minutes, fitness, performance rating, goals,
 * assists, cards, injuries, form, market value and morale changes) to the participating and squad players.
 *
 * Designed to be folded across multiple matches in a calendar window so that players
 * involved in multiple fixtures accumulate stats and fitness drain without overwriting.
 */
export function applyMatchConsequences(
  match: Match,
  result: SimulationResult,
  players: Player[],
  seasonId: string,
  competition?: Competition,
): Player[] {
  const disciplineRules = getDisciplineRules(match.competitionId, competition)
  const homeClubId = match.homeClubId ?? match.homeClub?.id ?? ''
  const awayClubId = match.awayClubId ?? match.awayClub?.id ?? ''

  const performanceByPlayer = new Map(
    result.playerPerformances.map((performance) => [performance.playerId, performance]),
  )

  const outcomeByClub = new Map<string, number>()
  if (result.result.homeGoals > result.result.awayGoals) {
    outcomeByClub.set(homeClubId, 2)
    outcomeByClub.set(awayClubId, -2)
  } else if (result.result.homeGoals < result.result.awayGoals) {
    outcomeByClub.set(homeClubId, -2)
    outcomeByClub.set(awayClubId, 2)
  } else {
    outcomeByClub.set(homeClubId, 0)
    outcomeByClub.set(awayClubId, 0)
  }

  const playerEvents = new Map<string, Match['events']>()
  for (const event of result.events) {
    if (!event.playerId) continue
    const list = playerEvents.get(event.playerId) ?? []
    list.push(event)
    playerEvents.set(event.playerId, list)
  }

  return players.map((player) => {
    const performance = performanceByPlayer.get(player.id)
    const events = playerEvents.get(player.id) ?? []
    const injuryMatchesRemaining = Math.max(0, (player.injuryMatchesRemaining ?? 0) - 1)
    const record = player.discipline?.[match.competitionId]
    const discipline = updateDiscipline(
      record,
      performance,
      match.round,
      disciplineRules,
      match.leg !== 1 && (match.matchday === undefined || match.isLastMatchday === true),
    )
    const hasRecord =
      record || discipline.yellowCards > 0 || discipline.suspensionMatchesRemaining > 0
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
      ...(hasRecord
        ? { discipline: { ...player.discipline, [match.competitionId]: discipline } }
        : {}),
    }

    if (performance) {
      updatedPlayer.fitness = performance.fitness
    }

    const currentMorale = player.morale ?? 70

    if (played) {
      const isHome = player.clubId === homeClubId
      const { homeGoals, awayGoals } = result.result
      const matchRating = calculateMatchRating(
        player,
        { goals, assists, yellowCards, redCards },
        isHome
          ? { scored: homeGoals, conceded: awayGoals }
          : { scored: awayGoals, conceded: homeGoals },
      )
      updatedPlayer.recentMatches = addRecentMatch(player, matchRating)

      const historyList = [...(player.history ?? [])]
      const existing = historyList.find((entry) => entry.seasonId === seasonId)
      const otherHistory = historyList.filter((entry) => entry.seasonId !== seasonId)

      const newAppearances = (existing?.appearances ?? 0) + 1
      const newGoals = (existing?.goals ?? 0) + goals
      const newAssists = ((existing?.assists ?? 0)) + assists
      const prevRating = existing?.averageRating ?? matchRating
      const prevAppearances = existing?.appearances ?? 0
      const newAverageRating = Number.isFinite(prevRating)
        ? (prevRating * prevAppearances + matchRating) / newAppearances
        : matchRating

      otherHistory.push({
        seasonId,
        clubId: player.clubId ?? homeClubId,
        appearances: newAppearances,
        goals: newGoals,
        assists: newAssists,
        averageRating: Math.round(newAverageRating * 10) / 10,
      })

      updatedPlayer = {
        ...updatedPlayer,
        history: otherHistory,
        morale: Math.max(
          0,
          Math.min(
            100,
            currentMorale +
              clubOutcome +
              goals * 2 -
              yellowCards -
              redCards * 3 -
              (injured ? 2 : 0),
          ),
        ),
      }
    } else {
      updatedPlayer.recentMatches = addRecentMatch(player, null)
      updatedPlayer.morale = Math.max(0, Math.min(100, currentMorale - (injured ? 2 : 0)))
    }

    return withMarketValue(updatedPlayer)
  })
}
