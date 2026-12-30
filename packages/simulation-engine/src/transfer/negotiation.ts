import type {
  Club,
  LocalizedText,
  Player,
  TransferObligation,
  TransferOffer,
  TransferResponse,
} from '@eleven/shared-types'
import { canAffordOffer } from './budget'
import { expectedClauseCost } from './clauses'
import { clauseWageFactor } from './terms'
import { localized } from '../utils/localized'

/** Below this share of the asking price the club does not even make a counter-offer. */
const MIN_NEGOTIABLE_SHARE = 0.7
/** A buyer never goes above this many times the market value. */
const MAX_BUYER_RATIO = 1.6

/** Clauses may never happen, so a seller counts them only up to this share of the asking price. */
const MAX_CLAUSE_SHARE = 0.2

/** What the club wants for the player: clubs that live off sales take less than the market value. */
export function getAskingPrice(player: Player, sellingClub: Club): number {
  const type = sellingClub.aiProfile.type
  const ratio = type === 'seller' ? 0.8 : type === 'developer' ? 1.4 : type === 'buyer' ? 1.3 : 1.0
  // Nobody has to pay more than the release clause
  return Math.min(Math.round(player.value * ratio), player.releaseClause || Infinity)
}

/** What the offer is worth to the selling club: the fee plus what the clauses are likely to bring. */
export function getOfferWorth(
  offer: Pick<TransferOffer, 'fee' | 'bonuses' | 'sellOnClause'>,
  player: Player,
  sellingClub: Club,
  buyer: Club,
): number {
  const limit = getAskingPrice(player, sellingClub) * MAX_CLAUSE_SHARE
  return offer.fee + Math.round(Math.min(limit, expectedClauseCost(offer, player, buyer)))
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

/** How much more of the wage a club accepts to pay for a player it wants to borrow. */
const MAX_SHARE_RAISE = 0.25
/** An obligation to buy is not worth more than this many times the value. */
const MAX_OBLIGATION_RATIO = 1.1

/** Whether the club that wants the player on loan takes the terms the managed club asked for. */
function borrowerAcceptsCounter(
  borrower: Club,
  obligations: TransferObligation[],
  offer: TransferOffer,
  player: Player,
): boolean {
  const { loan, originalTerms } = offer
  if (!loan) return false
  const before = originalTerms?.loan ?? loan
  if (loan.salaryShare > before.salaryShare + MAX_SHARE_RAISE + 0.001) return false
  // An option only gives the borrower a choice
  if (loan.purchase?.type !== 'obligation') return true
  const { fee } = loan.purchase
  return (
    fee <= player.value * MAX_OBLIGATION_RATIO &&
    canAffordOffer(borrower, obligations, {
      ...offer,
      fee,
      paymentSchedule: [{ id: `inst_${loan.id}`, amount: fee, dueDate: loan.endDate }],
    })
  )
}

/** Whether the buyer takes the terms the managed club asked for, clauses included. */
export function buyerAcceptsCounter(
  buyer: Club,
  obligations: TransferObligation[],
  offer: TransferOffer,
  player: Player,
): boolean {
  if (offer.type === 'loan') return borrowerAcceptsCounter(buyer, obligations, offer, player)
  const cost = offer.fee + expectedClauseCost(offer, player, buyer)
  return cost <= player.value * MAX_BUYER_RATIO && canAffordOffer(buyer, obligations, offer)
}

export function evaluateTransferOffer(
  offer: TransferOffer,
  player: Player,
  sellingClub: Club,
  buyer: Club,
): TransferResponse {
  const worth = getOfferWorth(offer, player, sellingClub, buyer)
  const decision = forecastFeeResponse(worth, player, sellingClub)
  if (decision === 'accepted') return { decision }
  if (decision === 'countered') {
    return {
      decision,
      counterOffer: {
        ...offer,
        // The clauses offered keep counting as part of the price
        fee: getAskingPrice(player, sellingClub) - (worth - offer.fee),
        status: 'pending',
      },
      reason: localized('transfers.reasons.belowExpectation'),
    }
  }
  return { decision: 'rejected', reason: localized('transfers.reasons.tooLow') }
}

export function evaluatePlayerInterest(
  player: Player,
  buyingClub: Club,
  offeredSalary: number,
  releaseClause?: number,
): { interested: boolean; reason?: LocalizedText } {
  const salaryRatio =
    offeredSalary / clauseWageFactor(player, releaseClause) / Math.max(1, player.salary)
  if (salaryRatio >= 1.2) return { interested: true }
  if (salaryRatio >= 1.0 && buyingClub.reputation >= 80) return { interested: true }
  if (player.morale < 40) return { interested: true, reason: localized('transfers.reasons.lowMorale') }
  if (salaryRatio < 0.9) return { interested: false, reason: localized('transfers.reasons.salaryTooLow') }
  return { interested: salaryRatio >= 1.0 }
}
