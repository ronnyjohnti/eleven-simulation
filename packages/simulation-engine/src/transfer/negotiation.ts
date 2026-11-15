import type { Player, Club } from '@eleven/shared-types'
import type { TransferOffer, TransferResponse } from '@eleven/shared-types'
import { calculateMarketValue } from './valuation'

// STUB: deterministic negotiation for build-health.

export function evaluateTransferOffer(offer: TransferOffer, player: Player, sellingClub: Club): TransferResponse {
  const market = calculateMarketValue(player, sellingClub.reputation)
  const ratio = offer.fee / Math.max(1, market)

  // seller vs buyer vs developer heuristics (simplified)
  const type = sellingClub.aiProfile.type
  const threshold = type === 'seller' ? 0.8 : type === 'developer' ? 1.4 : type === 'buyer' ? 1.3 : 1.0

  if (ratio >= threshold) {
    return { decision: 'accepted' }
  }
  if (ratio >= threshold * 0.7) {
    return {
      decision: 'countered',
      counterOffer: { ...offer, fee: Math.round(market * threshold), status: 'pending' },
      reason: 'Value below expectation',
    }
  }
  return { decision: 'rejected', reason: 'Offer too low' }
}

export function evaluatePlayerInterest(
  player: Player,
  buyingClub: Club,
  offeredSalary: number,
): { interested: boolean; reason?: string } {
  const salaryRatio = offeredSalary / Math.max(1, player.salary)
  if (salaryRatio >= 1.2) return { interested: true }
  if (salaryRatio >= 1.0 && buyingClub.reputation >= 80) return { interested: true }
  if (player.morale < 40) return { interested: true, reason: 'Low morale' }
  if (salaryRatio < 0.9) return { interested: false, reason: 'Salary too low' }
  return { interested: salaryRatio >= 1.0 }
}
