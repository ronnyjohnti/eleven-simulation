import type { TransferOffer } from '@eleven/shared-types'

export const TRANSFER_BONUSES = {
  championsLeague: 5_000_000,
  goals15: 3_000_000,
} as const

export type TransferBonusId = keyof typeof TRANSFER_BONUSES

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
