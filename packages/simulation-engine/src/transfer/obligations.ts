import type {
  Club,
  FinanceEntry,
  LocalizedText,
  Save,
  TransferBanStatus,
  TransferInstallment,
  TransferLegalCase,
  TransferNotice,
  TransferObligation,
  TransferObligationInstallment,
  TransferOffer,
  TransferRenegotiation,
} from '@eleven/shared-types'
import {
  addCareerDays,
  addCareerMonths,
  compareCareerDates,
  generateNoticeSchedule,
  generatePatienceDeadline,
  generateRulingDate,
  isValidCareerDate,
  toCareerDateKey,
} from './dates'
import { LocalizedError, localized } from '../utils/localized'

function cloneValue<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T
}

export const MONTHLY_TRANSFER_INTEREST_RATE = 0.01
export const MAX_TRANSFER_RENEGOTIATIONS = 2

export type ScheduleValidationErrorCode =
  | 'empty'
  | 'invalid_amount'
  | 'invalid_date'
  | 'unordered_dates'
  | 'date_in_past'
  | 'total_mismatch'

export interface ScheduleValidationResult {
  valid: boolean
  code?: ScheduleValidationErrorCode
  reason?: LocalizedText
}

export function validatePaymentSchedule(
  schedule: TransferInstallment[],
  totalFee: number,
  minDate?: string,
): ScheduleValidationResult {
  if (!Array.isArray(schedule) || schedule.length === 0) {
    return {
      valid: false,
      code: 'empty',
      reason: localized('errors.schedule.empty'),
    }
  }

  let sum = 0
  let previousDateKey: string | null = null
  const minDateKey = minDate && isValidCareerDate(minDate) ? toCareerDateKey(minDate) : null

  for (const installment of schedule) {
    if (!Number.isFinite(installment.amount) || installment.amount <= 0) {
      return {
        valid: false,
        code: 'invalid_amount',
        reason: localized('errors.schedule.invalidAmount'),
      }
    }
    if (!installment.dueDate || !isValidCareerDate(installment.dueDate)) {
      return {
        valid: false,
        code: 'invalid_date',
        reason: localized('errors.schedule.invalidDate'),
      }
    }
    const dateKey = toCareerDateKey(installment.dueDate)
    if (minDateKey && compareCareerDates(dateKey, minDateKey) < 0) {
      return {
        valid: false,
        code: 'date_in_past',
        reason: localized('errors.schedule.dateInPast'),
      }
    }
    if (previousDateKey && compareCareerDates(dateKey, previousDateKey) < 0) {
      return {
        valid: false,
        code: 'unordered_dates',
        reason: localized('errors.schedule.unorderedDates'),
      }
    }
    previousDateKey = dateKey
    sum += installment.amount
  }

  if (Math.round(sum) !== Math.round(totalFee)) {
    return {
      valid: false,
      code: 'total_mismatch',
      reason: localized('errors.schedule.totalMismatch'),
    }
  }

  return { valid: true }
}

export function createDefaultPaymentSchedule(
  totalFee: number,
  dueDate: string,
  idPrefix = 'inst',
): TransferInstallment[] {
  return [
    {
      id: `${idPrefix}_1`,
      amount: Math.round(totalFee),
      dueDate: toCareerDateKey(dueDate),
    },
  ]
}

export function getInstallmentTotalDue(installment: TransferObligationInstallment): number {
  return Math.round(installment.amount + installment.accruedInterest)
}

export function getObligationRemainingTotal(obligation: TransferObligation): number {
  return obligation.installments
    .filter((inst) => inst.status === 'scheduled')
    .reduce((sum, inst) => sum + getInstallmentTotalDue(inst), 0)
}

export function getObligationOverdueTotal(
  obligation: TransferObligation,
  currentDate: string,
): number {
  const currentKey = toCareerDateKey(currentDate)
  return obligation.installments
    .filter(
      (inst) => inst.status === 'scheduled' && compareCareerDates(inst.dueDate, currentKey) < 0,
    )
    .reduce((sum, inst) => sum + getInstallmentTotalDue(inst), 0)
}

export function buildObligationFromTransfer(
  offer: TransferOffer,
  transferId: string,
  createdAt: string,
): TransferObligation {
  const createdKey = toCareerDateKey(createdAt)
  const rawSchedule =
    offer.paymentSchedule && offer.paymentSchedule.length > 0
      ? offer.paymentSchedule
      : createDefaultPaymentSchedule(offer.fee, offer.date, `inst_${transferId}`)

  return {
    id: `obl_${transferId}`,
    transferId,
    playerId: offer.playerId,
    debtorClubId: offer.fromClubId,
    creditorClubId: offer.toClubId,
    originalFee: Math.round(offer.fee),
    createdAt: createdKey,
    lastInterestAccrualDate: createdKey,
    installments: rawSchedule.map((inst, index) => ({
      id: inst.id || `inst_${transferId}_${index + 1}`,
      amount: Math.round(inst.amount),
      dueDate: toCareerDateKey(inst.dueDate),
      accruedInterest: 0,
      status: 'scheduled',
    })),
    interestRateMonthly: MONTHLY_TRANSFER_INTEREST_RATE,
    renegotiationCount: 0,
    renegotiations: [],
    notices: [],
    status: 'current',
  }
}

export function getClubTransferBan(
  obligations: TransferObligation[],
  clubId: string,
): TransferBanStatus {
  const activeBanObligation = obligations.find(
    (obligation) =>
      obligation.debtorClubId === clubId &&
      obligation.status !== 'settled' &&
      obligation.legalCase?.status === 'ruled' &&
      obligation.legalCase.ruling === 'adverse',
  )

  if (!activeBanObligation || !activeBanObligation.legalCase) {
    return { active: false }
  }

  return {
    active: true,
    obligationId: activeBanObligation.id,
    creditorClubId: activeBanObligation.creditorClubId,
    jurisdiction: activeBanObligation.legalCase.jurisdiction,
    ...(activeBanObligation.legalCase.countryCode
      ? { countryCode: activeBanObligation.legalCase.countryCode }
      : {}),
    startedAt: activeBanObligation.legalCase.resolvedAt ?? activeBanObligation.legalCase.rulingDate,
  }
}

function appendFinanceEntry(entries: FinanceEntry[], entry: FinanceEntry): FinanceEntry[] {
  return [...entries, entry].slice(-100)
}

function resolveCaseOnCurrentOrSettled(
  legalCase: TransferLegalCase | undefined,
  dateKey: string,
): TransferLegalCase | undefined {
  if (!legalCase || legalCase.status === 'closed') return legalCase
  return {
    ...legalCase,
    status: 'closed',
    ruling: legalCase.ruling ?? 'dismissed',
    resolvedAt: dateKey,
  }
}

function recomputeObligationStatus(
  obligation: TransferObligation,
  currentDateKey: string,
): TransferObligation {
  const scheduled = obligation.installments.filter((inst) => inst.status === 'scheduled')
  const resolvedCase = resolveCaseOnCurrentOrSettled(obligation.legalCase, currentDateKey)
  if (scheduled.length === 0) {
    const next: TransferObligation = {
      ...obligation,
      status: 'settled',
    }
    if (resolvedCase) next.legalCase = resolvedCase
    else delete next.legalCase
    return next
  }

  const hasOverdue = scheduled.some((inst) => compareCareerDates(inst.dueDate, currentDateKey) < 0)
  if (!hasOverdue) {
    const next: TransferObligation = {
      ...obligation,
      status: 'current',
      notices: [],
    }
    delete next.firstOverdueDate
    delete next.patienceDeadline
    if (resolvedCase) next.legalCase = resolvedCase
    else delete next.legalCase
    return next
  }

  return {
    ...obligation,
    status: 'overdue',
  }
}

export interface PayInstallmentResult {
  obligation: TransferObligation
  debtorClub: Club
  creditorClub: Club
  amountPaid: number
}

export function payObligationInstallment(
  obligation: TransferObligation,
  installmentId: string,
  debtorClub: Club,
  creditorClub: Club,
  paymentDate: string,
  playerName?: string,
): PayInstallmentResult {
  const target = obligation.installments.find((inst) => inst.id === installmentId)
  if (!target) {
    throw new Error('Transfer installment was not found')
  }
  if (target.status === 'paid') {
    throw new LocalizedError(localized('errors.installmentPaid'))
  }

  const dateKey = toCareerDateKey(paymentDate)
  const amountPaid = getInstallmentTotalDue(target)
  const text = obligation.origin
    ? localized(
        obligation.origin === 'sellOn' ? 'finances.entries.sellOn' : 'finances.entries.transferBonus',
      )
    : playerName
      ? localized('finances.entries.installment', { player: playerName })
      : localized('finances.entries.transfer')

  const updatedDebtor: Club = {
    ...debtorClub,
    finances: {
      ...debtorClub.finances,
      balance: debtorClub.finances.balance - amountPaid,
      expenses: appendFinanceEntry(debtorClub.finances.expenses, {
        amount: amountPaid,
        category: 'transfer',
        text,
        date: dateKey,
      }),
    },
  }

  const updatedCreditor: Club = {
    ...creditorClub,
    finances: {
      ...creditorClub.finances,
      balance: creditorClub.finances.balance + amountPaid,
      revenues: appendFinanceEntry(creditorClub.finances.revenues, {
        amount: amountPaid,
        category: 'transfer',
        text,
        date: dateKey,
      }),
    },
  }

  const updatedObligation = recomputeObligationStatus(
    {
      ...obligation,
      installments: obligation.installments.map((inst) =>
        inst.id === installmentId ? { ...inst, status: 'paid', paidAt: dateKey } : inst,
      ),
    },
    dateKey,
  )

  return {
    obligation: updatedObligation,
    debtorClub: updatedDebtor,
    creditorClub: updatedCreditor,
    amountPaid,
  }
}

export function renegotiateTransferObligation(
  obligation: TransferObligation,
  newSchedule: TransferInstallment[],
  date: string,
  initiatedBy: 'user' | 'director' = 'user',
): TransferObligation {
  if (obligation.status === 'settled') {
    throw new LocalizedError(localized('errors.obligationSettled'))
  }
  if (obligation.renegotiationCount >= MAX_TRANSFER_RENEGOTIATIONS) {
    throw new LocalizedError(
      localized('errors.renegotiationLimit', { max: MAX_TRANSFER_RENEGOTIATIONS }),
      'Maximum number of renegotiations reached for this obligation',
    )
  }

  const dateKey = toCareerDateKey(date)
  const remainingTotal = getObligationRemainingTotal(obligation)
  const validation = validatePaymentSchedule(newSchedule, remainingTotal, dateKey)
  if (!validation.valid) {
    throw new LocalizedError(validation.reason ?? localized('errors.schedule.empty'))
  }

  const paidInstallments = obligation.installments.filter((inst) => inst.status === 'paid')
  const nextCount = obligation.renegotiationCount + 1
  const normalizedSchedule: TransferInstallment[] = newSchedule.map((inst, index) => ({
    id: inst.id || `${obligation.id}_reneg_${nextCount}_${index + 1}`,
    amount: Math.round(inst.amount),
    dueDate: toCareerDateKey(inst.dueDate),
  }))

  const renegotiationEntry: TransferRenegotiation = {
    id: `${obligation.id}_reneg_${nextCount}`,
    date: dateKey,
    schedule: normalizedSchedule,
    initiatedBy,
  }

  const nextInstallments: TransferObligationInstallment[] = [
    ...paidInstallments,
    ...normalizedSchedule.map((inst) => ({
      ...inst,
      accruedInterest: 0,
      status: 'scheduled' as const,
    })),
  ]

  const resolvedCase = resolveCaseOnCurrentOrSettled(obligation.legalCase, dateKey)
  const nextObligation: TransferObligation = {
    ...obligation,
    installments: nextInstallments,
    renegotiationCount: nextCount,
    renegotiations: [...obligation.renegotiations, renegotiationEntry],
    notices: [],
    status: 'current',
  }
  delete nextObligation.firstOverdueDate
  delete nextObligation.patienceDeadline
  if (resolvedCase) nextObligation.legalCase = resolvedCase
  else delete nextObligation.legalCase
  return nextObligation
}

export function determineLegalJurisdiction(
  debtorClub: Club | undefined,
  creditorClub: Club | undefined,
): { jurisdiction: 'national_federation' | 'fifa'; countryCode?: string } {
  if (
    debtorClub?.countryCode &&
    creditorClub?.countryCode &&
    debtorClub.countryCode === creditorClub.countryCode
  ) {
    return {
      jurisdiction: 'national_federation',
      countryCode: debtorClub.countryCode,
    }
  }
  return { jurisdiction: 'fifa' }
}

export interface ProcessObligationsInput {
  obligations: TransferObligation[]
  clubs: Club[]
  currentDate: string
  playerClubId: string
  careerMode: Save['careerMode']
}

export interface ProcessObligationsResult {
  obligations: TransferObligation[]
  clubs: Club[]
  deliveredNotices: Array<{ obligationId: string; notice: TransferNotice }>
  openedCases: Array<{ obligationId: string; legalCase: TransferLegalCase }>
  adverseRulings: Array<{ obligationId: string; legalCase: TransferLegalCase }>
  directorRenegotiations: string[]
}

/**
 * Advances all active transfer obligations up to `currentDate` idempotently:
 * 1. Accrues 1% monthly compound interest at each crossed monthly anniversary.
 * 2. In coach mode (and for AI debtor clubs), pays due installments if balance retains >= weeklyWage.
 * 3. Marks overdue obligations and generates deterministic patience deadlines + 2-5 notices.
 * 4. Delivers due notices; in coach mode, simulated director reschedules overdue installments +90d on first notice.
 * 5. Opens domestic/FIFA cases at patience deadline and issues rulings 30-90 days later.
 */
export function processTransferObligationsForDate(
  input: ProcessObligationsInput,
): ProcessObligationsResult {
  const currentKey = toCareerDateKey(input.currentDate)
  const clubMap = new Map(input.clubs.map((club) => [club.id, cloneValue(club)]))
  const updatedObligations: TransferObligation[] = []
  const deliveredNotices: Array<{ obligationId: string; notice: TransferNotice }> = []
  const openedCases: Array<{ obligationId: string; legalCase: TransferLegalCase }> = []
  const adverseRulings: Array<{ obligationId: string; legalCase: TransferLegalCase }> = []
  const directorRenegotiations: string[] = []

  for (const rawObligation of input.obligations) {
    if (rawObligation.status === 'settled') {
      updatedObligations.push(rawObligation)
      continue
    }

    let obligation: TransferObligation = cloneValue(rawObligation)
    const debtor = clubMap.get(obligation.debtorClubId)
    const creditor = clubMap.get(obligation.creditorClubId)

    // 1. Accrue 1% monthly compound interest for each crossed monthly anniversary
    let lastAccrual = obligation.lastInterestAccrualDate
      ? toCareerDateKey(obligation.lastInterestAccrualDate)
      : toCareerDateKey(obligation.createdAt)
    let nextAnniversary = addCareerMonths(lastAccrual, 1)

    while (compareCareerDates(nextAnniversary, currentKey) <= 0) {
      let monthlyInterestTotal = 0
      obligation = {
        ...obligation,
        installments: obligation.installments.map((inst) => {
          if (inst.status !== 'scheduled') return inst
          const principalPlusInterest = inst.amount + inst.accruedInterest
          const interestDelta = Math.round(principalPlusInterest * obligation.interestRateMonthly)
          monthlyInterestTotal += interestDelta
          return {
            ...inst,
            accruedInterest: inst.accruedInterest + interestDelta,
          }
        }),
        lastInterestAccrualDate: nextAnniversary,
      }

      if (monthlyInterestTotal > 0 && debtor) {
        debtor.finances = {
          ...debtor.finances,
          expenses: appendFinanceEntry(debtor.finances.expenses, {
            amount: monthlyInterestTotal,
            category: 'transfer_interest',
            text: localized('finances.entries.transferInterest', {
              rate: Math.round(obligation.interestRateMonthly * 100),
            }),
            date: nextAnniversary,
          }),
        }
      }

      lastAccrual = nextAnniversary
      nextAnniversary = addCareerMonths(lastAccrual, 1)
    }

    // 2. Simulated director auto-payment for coach mode or AI clubs
    const isUserManagedDirect =
      obligation.debtorClubId === input.playerClubId && input.careerMode !== 'coach'

    if (!isUserManagedDirect && debtor && creditor) {
      for (const inst of obligation.installments) {
        if (inst.status !== 'scheduled') continue
        if (compareCareerDates(inst.dueDate, currentKey) > 0) continue

        const totalDue = getInstallmentTotalDue(inst)
        const remainingAfterPayment = debtor.finances.balance - totalDue
        if (remainingAfterPayment >= debtor.finances.weeklyWage) {
          const paid = payObligationInstallment(
            obligation,
            inst.id,
            debtor,
            creditor,
            currentKey,
          )
          obligation = paid.obligation
          clubMap.set(debtor.id, paid.debtorClub)
          clubMap.set(creditor.id, paid.creditorClub)
        }
      }
    }

    // Re-fetch latest club references in case payments mutated them
    const currentDebtor = clubMap.get(obligation.debtorClubId)
    const currentCreditor = clubMap.get(obligation.creditorClubId)

    // 3. Evaluate overdue status & initialize patience deadline + notices
    obligation = recomputeObligationStatus(obligation, currentKey)

    if (obligation.status === 'overdue') {
      if (!obligation.firstOverdueDate) {
        const earliestOverdue = obligation.installments
          .filter(
            (inst) => inst.status === 'scheduled' && compareCareerDates(inst.dueDate, currentKey) < 0,
          )
          .sort((a, b) => compareCareerDates(a.dueDate, b.dueDate))[0]
        const firstOverdueDate = earliestOverdue
          ? toCareerDateKey(earliestOverdue.dueDate)
          : currentKey
        const patienceDeadline = generatePatienceDeadline(obligation.id, firstOverdueDate)
        const notices = generateNoticeSchedule(
          obligation.id,
          firstOverdueDate,
          patienceDeadline,
          obligation.renegotiationCount,
        )
        obligation = {
          ...obligation,
          firstOverdueDate,
          patienceDeadline,
          notices,
        }
      }

      // 4. Deliver due notices
      let firstNoticeDeliveredNow = false
      obligation = {
        ...obligation,
        notices: obligation.notices.map((notice, idx) => {
          if (!notice.deliveredAt && compareCareerDates(notice.scheduledDate, currentKey) <= 0) {
            const delivered: TransferNotice = {
              ...notice,
              deliveredAt: currentKey,
            }
            deliveredNotices.push({ obligationId: obligation.id, notice: delivered })
            if (idx === 0) firstNoticeDeliveredNow = true
            return delivered
          }
          return notice
        }),
      }

      // Coach mode: simulated director reschedules overdue installments 90 days forward on first notice
      if (
        !isUserManagedDirect &&
        firstNoticeDeliveredNow &&
        obligation.renegotiationCount < MAX_TRANSFER_RENEGOTIATIONS
      ) {
        const rescheduledDate = addCareerDays(currentKey, 90)
        const proposedSchedule: TransferInstallment[] = obligation.installments
          .filter((inst) => inst.status === 'scheduled')
          .map((inst) => ({
            id: inst.id,
            amount: getInstallmentTotalDue(inst),
            dueDate:
              compareCareerDates(inst.dueDate, currentKey) < 0
                ? rescheduledDate
                : toCareerDateKey(inst.dueDate),
          }))
          .sort((a, b) => compareCareerDates(a.dueDate, b.dueDate))

        if (proposedSchedule.length > 0) {
          obligation = renegotiateTransferObligation(
            obligation,
            proposedSchedule,
            currentKey,
            'director',
          )
          directorRenegotiations.push(obligation.id)
        }
      }
    }

    // 5. Escalate to national federation / FIFA at patience deadline and issue ruling 30-90 days later
    if (
      obligation.status === 'overdue' &&
      obligation.patienceDeadline &&
      compareCareerDates(obligation.patienceDeadline, currentKey) <= 0 &&
      (!obligation.legalCase || obligation.legalCase.status === 'closed')
    ) {
      const { jurisdiction, countryCode } = determineLegalJurisdiction(currentDebtor, currentCreditor)
      const filedAt = toCareerDateKey(obligation.patienceDeadline)
      const rulingDate = generateRulingDate(obligation.id, filedAt)
      const legalCase: TransferLegalCase = {
        id: `${obligation.id}_case_${obligation.renegotiationCount}`,
        jurisdiction,
        ...(countryCode ? { countryCode } : {}),
        status: 'filed',
        filedAt,
        rulingDate,
      }
      obligation = {
        ...obligation,
        legalCase,
      }
      openedCases.push({ obligationId: obligation.id, legalCase })
    }

    if (
      obligation.legalCase?.status === 'filed' &&
      compareCareerDates(obligation.legalCase.rulingDate, currentKey) <= 0
    ) {
      if (obligation.status === 'overdue') {
        const ruledCase: TransferLegalCase = {
          ...obligation.legalCase,
          status: 'ruled',
          ruling: 'adverse',
          resolvedAt: obligation.legalCase.rulingDate,
        }
        obligation = {
          ...obligation,
          legalCase: ruledCase,
        }
        adverseRulings.push({ obligationId: obligation.id, legalCase: ruledCase })
      } else {
        const resolved = resolveCaseOnCurrentOrSettled(obligation.legalCase, currentKey)
        if (resolved) {
          obligation = { ...obligation, legalCase: resolved }
        }
      }
    }

    updatedObligations.push(obligation)
  }

  return {
    obligations: updatedObligations,
    clubs: Array.from(clubMap.values()),
    deliveredNotices,
    openedCases,
    adverseRulings,
    directorRenegotiations,
  }
}
