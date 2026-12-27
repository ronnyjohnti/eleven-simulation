import type {
  Club,
  LocalizedText,
  Player,
  TransferOffer,
  TransferResponse,
} from '@eleven/shared-types'
import { calculateMarketValue } from './valuation'
import { localized } from '../utils/localized'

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
      reason: localized('transfers.reasons.belowExpectation'),
    }
  }
  return { decision: 'rejected', reason: localized('transfers.reasons.tooLow') }
}

export function evaluatePlayerInterest(
  player: Player,
  buyingClub: Club,
  offeredSalary: number,
): { interested: boolean; reason?: LocalizedText } {
  const salaryRatio = offeredSalary / Math.max(1, player.salary)
  if (salaryRatio >= 1.2) return { interested: true }
  if (salaryRatio >= 1.0 && buyingClub.reputation >= 80) return { interested: true }
  if (player.morale < 40) return { interested: true, reason: localized('transfers.reasons.lowMorale') }
  if (salaryRatio < 0.9) return { interested: false, reason: localized('transfers.reasons.salaryTooLow') }
  return { interested: salaryRatio >= 1.0 }
}
