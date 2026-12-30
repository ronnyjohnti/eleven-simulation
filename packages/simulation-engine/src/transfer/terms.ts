import type { Player, TransferBonusId, TransferBonuses, TransferOffer } from '@eleven/shared-types'
import { addCareerMonths, parseCareerDateParts } from './dates'

export const MIN_CONTRACT_MONTHS = 6
export const MAX_CONTRACT_MONTHS = 60

/** The usual value of each bonus, which the manager may change. */
export const TRANSFER_BONUSES: Record<TransferBonusId, number> = {
  championsLeague: 5_000_000,
  goals15: 3_000_000,
}

export function bonusValue(bonuses: TransferBonuses | undefined, id: TransferBonusId): number {
  const value = bonuses?.[id]
  return typeof value === 'number' ? Math.max(0, value) : value ? TRANSFER_BONUSES[id] : 0
}

/** Last day of the contract that an offer gives to the player. */
export const contractEndOf = (
  offer: Pick<TransferOffer, 'contractUntil' | 'contractYears' | 'date'>,
): string => offer.contractUntil ?? addCareerMonths(offer.date, offer.contractYears * 12)

/** Contracts are agreed by the month, whatever the day in which they begin. */
export function isContractLengthValid(start: string, until: string): boolean {
  const [from, to] = [parseCareerDateParts(start), parseCareerDateParts(until)]
  if (!from || !to) return false
  const months = (to.year - from.year) * 12 + to.month - from.month
  return months >= MIN_CONTRACT_MONTHS && months <= MAX_CONTRACT_MONTHS
}

/** Up to this many times his value, the clause does not tie the player more than he accepts. */
const FAIR_CLAUSE_RATIO = 3
const LOW_CLAUSE_RATIO = 1.25
const LOW_CLAUSE_DISCOUNT = 0.95
const WAGE_PER_EXTRA_VALUE = 0.03
const MAX_CLAUSE_RAISE = 0.25

/** How much more, or less, the player asks for because of his release clause. */
export function clauseWageFactor(player: Pick<Player, 'value'>, releaseClause = 0): number {
  if (releaseClause <= 0) return 1
  const ratio = releaseClause / Math.max(1, player.value)
  if (ratio <= LOW_CLAUSE_RATIO) return LOW_CLAUSE_DISCOUNT
  return 1 + Math.min(MAX_CLAUSE_RAISE, Math.max(0, ratio - FAIR_CLAUSE_RATIO) * WAGE_PER_EXTRA_VALUE)
}

/** The offer reaches the release clause, so the club cannot refuse it. */
export const paysReleaseClause = (
  offer: Pick<TransferOffer, 'type' | 'fee'>,
  player: Pick<Player, 'releaseClause'>,
): boolean =>
  offer.type === 'permanent' && Boolean(player.releaseClause) && offer.fee >= player.releaseClause!

/** The player without what only belonged to the contract that he leaves. */
export function withoutContractTerms(player: Player): Player {
  const free = { ...player }
  delete free.listedFor
  delete free.releaseClause
  delete free.preContract
  return free
}
