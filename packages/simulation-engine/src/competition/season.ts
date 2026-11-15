import type { Standing } from '@eleven/shared-types'

export interface PromotionRelegationResult {
  nextSerieAClubIds: string[]
  nextSerieBClubIds: string[]
  championId: string
  promotedIds: string[]
  relegatedIds: string[]
}

/**
 * Applies end-of-season promotion and relegation between two linked tiers
 * (e.g., Brasileirão Série A and Série B).
 */
export function applyPromotionRelegation(
  serieAStandings: Standing[],
  serieBStandings: Standing[],
  relegationSpots = 4,
  promotionSpots = 4,
): PromotionRelegationResult {
  const serieAOrder = serieAStandings.map((s) => s.clubId)
  const serieBOrder = serieBStandings.map((s) => s.clubId)

  const relCount = Math.min(relegationSpots, serieAOrder.length)
  const promCount = Math.min(promotionSpots, serieBOrder.length)

  const relegatedIds = relCount > 0 ? serieAOrder.slice(-relCount) : []
  const promotedIds = promCount > 0 ? serieBOrder.slice(0, promCount) : []

  const relegatedSet = new Set(relegatedIds)
  const promotedSet = new Set(promotedIds)

  const nextSerieAClubIds = [
    ...serieAOrder.filter((id) => !relegatedSet.has(id)),
    ...promotedIds,
  ]
  const nextSerieBClubIds = [
    ...relegatedIds,
    ...serieBOrder.filter((id) => !promotedSet.has(id)),
  ]

  return {
    nextSerieAClubIds,
    nextSerieBClubIds,
    championId: serieAOrder[0] ?? '',
    promotedIds,
    relegatedIds,
  }
}
