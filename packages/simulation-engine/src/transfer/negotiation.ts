import type {
  Club,
  LocalizedText,
  Player,
  TransferObligation,
  TransferOffer,
  TransferResponse,
} from '@eleven/shared-types'
import { canAffordOffer } from './budget'
import { localized } from '../utils/localized'

/** Below this share of the asking price the club does not even make a counter-offer. */
const MIN_NEGOTIABLE_SHARE = 0.7
/** A buyer never goes above this many times the market value. */
const MAX_BUYER_RATIO = 1.6

/** What the club wants for the player: clubs that live off sales take less than the market value. */
export function getAskingPrice(player: Player, sellingClub: Club): number {
  const type = sellingClub.aiProfile.type
  const ratio = type === 'seller' ? 0.8 : type === 'developer' ? 1.4 : type === 'buyer' ? 1.3 : 1.0
  return Math.round(player.value * ratio)
}

export type FeeForecast = 'accepted' | 'countered' | 'rejected'

export function forecastFeeResponse(
  fee: number,
  player: Player,
  sellingClub: Club,
): FeeForecast {
  const askingPrice = getAskingPrice(player, sellingClub)
  if (fee >= askingPrice) return 'accepted'
  return fee >= askingPrice * MIN_NEGOTIABLE_SHARE ? 'countered' : 'rejected'
}

/** Whether the buyer takes the fee the managed club asked for. */
export function buyerAcceptsCounter(
  buyer: Club,
  obligations: TransferObligation[],
  offer: TransferOffer,
  player: Player,
): boolean {
  return offer.fee <= player.value * MAX_BUYER_RATIO && canAffordOffer(buyer, obligations, offer)
}

export function evaluateTransferOffer(
  offer: TransferOffer,
  player: Player,
  sellingClub: Club,
): TransferResponse {
  const decision = forecastFeeResponse(offer.fee, player, sellingClub)
  if (decision === 'accepted') return { decision }
  if (decision === 'countered') {
    return {
      decision,
      counterOffer: { ...offer, fee: getAskingPrice(player, sellingClub), status: 'pending' },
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
