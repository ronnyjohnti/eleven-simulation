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
  bonusValue,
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
    .map((id) => ({ id, value: bonusValue(offer.bonuses, id) }))
    .filter(({ value }) => value > 0)
}

/** What the manager chooses when he asks for a loan. */
export interface LoanTerms {
  months: number
  salaryShare: number
  purchase?: LoanPurchase
  noEarlyReturn: boolean
}

/** What is agreed with the player himself. */
export interface ContractTerms {
  /** By the week, in euros. */
  salary: number
  /** Last day of the contract. */
  contractUntil: string
  releaseClause?: number
  squadRole?: string
}

/** What the negotiation gives when the manager sends his offer. */
export interface OfferTerms {
  /** The player comes for free when his contract ends. */
  preContract?: boolean
  type: 'permanent' | 'loan'
  fee: number
  loan?: LoanTerms
  schedule: TransferInstallment[]
  /** Already known when there is no club to convince first. */
  contract?: ContractTerms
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

/** Length of the contract while the player was not heard yet. */
const DEFAULT_CONTRACT_YEARS = 3

export function buildOffer(
  player: Player,
  { playerClubId, currentDate }: Pick<Save, 'playerClubId' | 'currentDate'>,
  terms: OfferTerms,
): TransferOffer {
  const toClubId = ownerIdOf(player) ?? ''
  return {
    id: generateUuid(),
    playerId: player.id,
    fromClubId: playerClubId,
    toClubId,
    type: terms.type,
    fee: terms.fee,
    salary: player.salary,
    contractYears: DEFAULT_CONTRACT_YEARS,
    status: 'pending',
    date: currentDate,
    ...terms.contract,
    ...(terms.preContract ? { preContract: true } : {}),
    ...(terms.type === 'permanent' && toClubId && !terms.contract ? { awaitsPlayer: true } : {}),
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
