import type {
  Club,
  TransferInstallment,
  TransferObligation,
  TransferOffer,
} from '@eleven/shared-types'
import { toCareerDateKey } from './dates'
import { createDefaultPaymentSchedule } from './obligations'

export interface TransferBudgetYear {
  year: number
  /** What the club may commit to signings in each calendar year. */
  budget: number
  /** Instalments of signings due in the year, paid or not. */
  committed: number
  available: number
}

/** What the managed club expects from one season to the next. */
export interface BudgetOutlook {
  /** The season in progress, whose budget is already known. */
  year: number
  /** Result of a year of average weeks. */
  yearlyResult: number
}

export function installmentYear(installment: Pick<TransferInstallment, 'dueDate'>): number {
  return Number(toCareerDateKey(installment.dueDate).slice(0, 4))
}

/** The budget of the next season: the one of this season, plus what the club earns in a year. */
export function nextTransferBudget(club: Club, yearlyResult: number): number {
  return Math.max(0, Math.round(club.finances.transferBudget + yearlyResult))
}

/** The budget renews every year, and each instalment counts only in the year it is due. */
export function getTransferBudgetYear(
  club: Club,
  obligations: TransferObligation[],
  year: number,
  outlook?: BudgetOutlook,
): TransferBudgetYear {
  const budget =
    outlook && year > outlook.year
      ? nextTransferBudget(club, outlook.yearlyResult)
      : club.finances.transferBudget
  const { signings } = club.finances
  const paidAtOnce = signings?.year === year ? signings.amount : 0
  const committed = obligations
    .filter((obligation) => obligation.debtorClubId === club.id)
    .flatMap((obligation) => obligation.installments)
    .filter((installment) => installmentYear(installment) === year)
    .reduce((sum, installment) => sum + installment.amount, paidAtOnce)
  return { year, budget, committed: Math.max(0, committed), available: Math.max(0, budget - committed) }
}

/** The current year and every later one that already has instalments. */
export function getTransferBudgetYears(
  club: Club,
  obligations: TransferObligation[],
  currentDate: string,
  outlook?: BudgetOutlook,
): TransferBudgetYear[] {
  const current = installmentYear({ dueDate: currentDate })
  const later = obligations
    .filter((obligation) => obligation.debtorClubId === club.id)
    .flatMap((obligation) => obligation.installments.map(installmentYear))
    .filter((year) => year > current)
  return [...new Set([current, ...later])]
    .sort((a, b) => a - b)
    .map((year) => getTransferBudgetYear(club, obligations, year, outlook))
}

export interface ScheduleBudgetYear extends TransferBudgetYear {
  /** What the new payments would take from the year. */
  required: number
  fits: boolean
}

/** How a payment schedule weighs on the budget of each year it touches. */
export function checkScheduleBudget(
  club: Club,
  obligations: TransferObligation[],
  schedule: TransferInstallment[],
  outlook?: BudgetOutlook,
): ScheduleBudgetYear[] {
  const years = [...new Set(schedule.map(installmentYear))].sort((a, b) => a - b)
  return years.map((year) => {
    const required = schedule
      .filter((installment) => installmentYear(installment) === year)
      .reduce((sum, installment) => sum + installment.amount, 0)
    const state = getTransferBudgetYear(club, obligations, year, outlook)
    return { ...state, required, fits: required <= state.available }
  })
}

/** Whether the buyer's budgets, and its cash for what is due this year, cover the offer. */
export function canAffordOffer(
  buyer: Club,
  obligations: TransferObligation[],
  offer: TransferOffer,
): boolean {
  const schedule = offer.paymentSchedule?.length
    ? offer.paymentSchedule
    : createDefaultPaymentSchedule(offer.fee, offer.date)
  const offerYear = installmentYear({ dueDate: offer.date })
  return checkScheduleBudget(buyer, obligations, schedule).every(
    ({ year, required, fits }) =>
      fits && (year !== offerYear || required <= buyer.finances.balance),
  )
}

/** Keeps the dates and proportions of a schedule when the fee changes. */
export function rescaleSchedule(
  schedule: TransferInstallment[],
  fee: number,
): TransferInstallment[] {
  const total = schedule.reduce((sum, installment) => sum + installment.amount, 0)
  let left = Math.round(fee)
  return schedule.map((installment, index) => {
    const isLast = index === schedule.length - 1
    const amount = isLast ? left : Math.round((installment.amount / total) * fee)
    left -= amount
    return { ...installment, amount }
  })
}
