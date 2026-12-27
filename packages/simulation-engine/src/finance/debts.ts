import type { Club, Debt, FinanceEntry, LocalizedText } from '@eleven/shared-types'
import { addCareerMonths, daysBetweenCareerDates, toCareerDateKey } from '../transfer/dates'
import { LocalizedError, localized } from '../utils/localized'

const LOAN_INTEREST = 12
export const LOAN_BANK = 'Banco Horizonte'
/** The bank lends until its loans reach this many weeks of income. */
const LOAN_LIMIT_WEEKS = 13
export const LOAN_MONTHS = [12, 24, 36] as const

const weeksLeft = (debt: Debt, date: string) =>
  Math.max(1, Math.ceil(daysBetweenCareerDates(toCareerDateKey(date), debt.dueDate) / 7))

/** The same part of the debt every week, so that nothing is left on its last day. */
export function weeklyAmortization(debt: Debt, date: string): number {
  return Math.max(0, debt.amount) / weeksLeft(debt, date)
}

export const weeklyInterest = (debt: Debt) =>
  (Math.max(0, debt.amount) * Math.max(0, debt.interestRate)) / 5200

export function amortizeDebts(debts: Debt[], date: string): Debt[] {
  return debts
    .map((debt) => ({ ...debt, amount: debt.amount - weeklyAmortization(debt, date) }))
    .filter((debt) => debt.amount >= 1)
}

/** How much the bank still lends to a club with this weekly income. */
export function loanLimit(club: Club, weeklyIncome: number): number {
  const borrowed = club.finances.debts
    .filter(({ creditorName }) => creditorName === LOAN_BANK)
    .reduce((sum, { amount }) => sum + amount, 0)
  const limit = weeklyIncome * LOAN_LIMIT_WEEKS - borrowed
  return Math.max(0, Math.floor(limit / 10_000) * 10_000)
}

function withEntry(
  club: Club,
  side: 'revenues' | 'expenses',
  amount: number,
  text: LocalizedText,
  date: string,
): Club {
  const entry: FinanceEntry = { amount, category: 'debt', text, date: toCareerDateKey(date) }
  return {
    ...club,
    finances: {
      ...club.finances,
      balance: club.finances.balance + (side === 'revenues' ? amount : -amount),
      [side]: [...club.finances[side], entry],
    },
  }
}

export function takeLoan(
  club: Club,
  amount: number,
  months: number,
  weeklyIncome: number,
  date: string,
): Club {
  if (!(amount > 0) || amount > loanLimit(club, weeklyIncome)) {
    throw new LocalizedError(localized('errors.loanLimit'))
  }
  const debt: Debt = {
    amount,
    interestRate: LOAN_INTEREST,
    dueDate: addCareerMonths(toCareerDateKey(date), months),
    creditorName: LOAN_BANK,
  }
  const text = localized('finances.entries.loan', { creditor: LOAN_BANK })
  const paid = withEntry(club, 'revenues', amount, text, date)
  return { ...paid, finances: { ...paid.finances, debts: [...paid.finances.debts, debt] } }
}

/** Pays a part of a debt, or all of it, before its date. */
export function payDebt(club: Club, index: number, amount: number, date: string): Club {
  const debt = club.finances.debts[index]
  if (!debt || !(amount > 0)) throw new LocalizedError(localized('errors.debtNotFound'))
  const paid = Math.min(amount, debt.amount)
  if (club.finances.balance < paid) throw new LocalizedError(localized('errors.debtBalance'))
  const text = localized('finances.entries.debtPayment', { creditor: debt.creditorName })
  const updated = withEntry(club, 'expenses', paid, text, date)
  const debts = club.finances.debts
    .map((item, position) =>
      position === index ? { ...item, amount: item.amount - paid } : item,
    )
    .filter((item) => item.amount >= 1)
  return { ...updated, finances: { ...updated.finances, debts } }
}
