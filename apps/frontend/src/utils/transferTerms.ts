import type {
  CurrencyCode,
  LoanDeal,
  LoanPurchase,
  Player,
  Save,
  TransferBonuses,
  TransferBonusId,
  TransferInstallment,
  TransferOffer,
} from '@eleven/shared-types'
import {
  addCareerMonths,
  isBorrowed,
  ownerIdOf,
  toCareerDateKey,
  TRANSFER_BONUSES,
} from '@eleven/simulation-engine'
import { i18n } from '@/i18n'
import { formatGameDate } from './gameText'
import { formatOriginalMoney } from './money'
import { generateUuid } from './uuid'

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

/** What the manager chooses when he asks for a loan. */
export interface LoanTerms {
  months: number
  salaryShare: number
  purchase?: LoanPurchase
  noEarlyReturn: boolean
}

/** What the negotiation gives when the manager sends his offer. */
export interface OfferTerms {
  type: 'permanent' | 'loan'
  fee: number
  salary: number
  loan?: LoanTerms
  schedule: TransferInstallment[]
  contractYears: number
  squadRole: string
  bonuses?: TransferBonuses
  sellOnClause?: number
}

/** What the negotiation gives when the manager answers an offer with other terms. */
export interface CounterTerms {
  offerId: string
  fee: number
  downpayment?: number
  schedule?: TransferInstallment[]
  bonuses?: TransferBonuses
  sellOnClause?: number
  loan?: { salaryShare: number; purchase?: LoanPurchase }
  responseScheduledDate: string
  delayHours: number
}

/** The deal of a new loan or, for who already plays for the club, of a longer one. */
export function buildLoanDeal(
  player: Player,
  toClubId: string,
  terms: LoanTerms,
  date: string,
): LoanDeal {
  const startDate = toCareerDateKey(date)
  const isExtension = isBorrowed(player) && player.clubId === toClubId
  return {
    id: generateUuid(),
    playerId: player.id,
    fromClubId: ownerIdOf(player) ?? '',
    toClubId,
    startDate,
    endDate: addCareerMonths(isExtension ? player.loan!.loanUntil : startDate, terms.months),
    salaryShare: terms.salaryShare,
    ...(terms.purchase ? { purchase: { ...terms.purchase } } : {}),
    ...(terms.noEarlyReturn ? { noEarlyReturn: true } : {}),
  }
}

export function buildOffer(
  player: Player,
  { playerClubId, currentDate }: Pick<Save, 'playerClubId' | 'currentDate'>,
  terms: OfferTerms,
): TransferOffer {
  return {
    id: generateUuid(),
    playerId: player.id,
    fromClubId: playerClubId,
    toClubId: ownerIdOf(player) ?? '',
    type: terms.type,
    fee: terms.fee,
    salary: terms.salary,
    contractYears: terms.contractYears,
    status: 'pending',
    date: currentDate,
    ...(terms.bonuses ? { bonuses: terms.bonuses } : {}),
    ...(terms.sellOnClause ? { sellOnClause: terms.sellOnClause } : {}),
    ...(terms.type === 'loan' && terms.loan
      ? { loan: buildLoanDeal(player, playerClubId, terms.loan, currentDate) }
      : terms.schedule.length > 0
        ? { paymentSchedule: terms.schedule.map((installment) => ({ ...installment })) }
        : {}),
  }
}

type Translate = (key: string, params?: Record<string, string>) => string

/** Lines with the terms of a loan, to be read in the offers and in the player. */
export function loanTermRows(loan: LoanDeal, currency: CurrencyCode) {
  const { t } = i18n.global as unknown as { t: Translate }
  return [
    {
      icon: 'event',
      label: t('inbox.financialBreakdown.loanUntil'),
      value: formatGameDate(loan.endDate),
    },
    {
      icon: 'payments',
      label: t('transfers.loanTerms.borrowerShare'),
      value: `${Math.round(loan.salaryShare * 100)}%`,
    },
    ...(loan.purchase
      ? [
          {
            icon: 'shopping_bag',
            label: t(`transfers.loanTerms.clauses.${loan.purchase.type}`),
            value: formatOriginalMoney(loan.purchase.fee, currency),
          },
        ]
      : []),
    ...(loan.noEarlyReturn
      ? [
          {
            icon: 'lock',
            label: t('transfers.loanTerms.noEarlyReturn'),
            value: t('transfers.loanTerms.yes'),
          },
        ]
      : []),
  ]
}
