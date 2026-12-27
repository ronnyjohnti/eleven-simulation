import type { TransferBonusId, TransferOffer } from '@eleven/shared-types'
import { TRANSFER_BONUSES } from '@eleven/simulation-engine'

export interface TransferBonus {
  id: TransferBonusId
  value: number
}

/** The bonuses that are part of the terms of an offer. */
export function offerBonuses(offer: Pick<TransferOffer, 'bonuses'>): TransferBonus[] {
  return (Object.keys(TRANSFER_BONUSES) as TransferBonusId[])
    .filter((id) => offer.bonuses?.[id])
    .map((id) => ({ id, value: TRANSFER_BONUSES[id] }))
}
