import type {
  Club,
  LoanDeal,
  LocalizedText,
  Player,
  TransferOffer,
  TransferRecord,
  TransferResponse,
} from '@eleven/shared-types'
import { compareCareerDates, toCareerDateKey } from './dates'
import { getAskingPrice } from './negotiation'
import {
  MAX_CONTRACT_MONTHS,
  MIN_CONTRACT_MONTHS,
  clauseWageFactor,
  isContractLengthValid,
} from './terms'
import { fairWeeklyWage } from './wages'
import { localized } from '../utils/localized'

/** A valued player asks for more, but never above this many times the current salary. */
const MAX_RENEWAL_RAISE = 1.5

export interface ContractRenewalResult {
  accepted: boolean
  reason?: LocalizedText
  requestedSalary?: number
  newContractUntil?: string
}

/** The current salary, or more when the player became worth it. */
export function getExpectedSalary(player: Player, club?: Pick<Club, 'countryCode'>): number {
  return Math.max(
    player.salary,
    Math.min(player.salary * MAX_RENEWAL_RAISE, fairWeeklyWage(player, club?.countryCode)),
  )
}

/**
 * Evaluates a player's willingness to sign a contract renewal with their current club.
 */
export function evaluateContractRenewal(
  player: Player,
  club: Club,
  offeredSalary: number,
  contractUntil: string,
  currentDate: string,
  releaseClause?: number,
): ContractRenewalResult {
  const repDiscount = club.reputation >= 80 ? 0.92 : 1.0
  const moraleFactor = player.morale < 40 ? 1.15 : player.morale >= 80 ? 0.95 : 1.0
  const requestedSalary = Math.max(
    1000,
    Math.round(
      getExpectedSalary(player, club) *
        repDiscount *
        moraleFactor *
        clauseWageFactor(player, releaseClause),
    ),
  )
  return acceptContractTerms(requestedSalary, offeredSalary, contractUntil, currentDate)
}

/** The player signs when the salary is close enough to the requested one. */
export function acceptContractTerms(
  requestedSalary: number,
  offeredSalary: number,
  contractUntil: string,
  /** The day in which the contract begins. */
  startDate: string,
): ContractRenewalResult {
  if (!Number.isFinite(offeredSalary) || offeredSalary <= 0) {
    return { accepted: false, reason: localized('transfers.reasons.salaryNotPositive') }
  }
  if (!isContractLengthValid(startDate, contractUntil)) {
    return {
      accepted: false,
      reason: localized('transfers.reasons.contractLength', {
        min: MIN_CONTRACT_MONTHS,
        max: MAX_CONTRACT_MONTHS / 12,
      }),
    }
  }

  if (offeredSalary >= Math.round(requestedSalary * 0.95)) {
    return { accepted: true, newContractUntil: toCareerDateKey(contractUntil) }
  }

  return {
    accepted: false,
    reason: localized('transfers.reasons.salaryTooLow'),
    requestedSalary,
  }
}

/** How much each term weighs for the owner, which lends from this score on. */
const LOAN_SCORE_ACCEPTED = 0.5
const LOAN_SCORE_NEGOTIABLE = 0.25
const LOAN_SCORES = { fee: 0.15, noEarlyReturn: 0.1, option: 0.1, obligation: 0.3 }
/** The owner does not agree on a price below this share of what it would ask in a sale. */
const MIN_PURCHASE_SHARE = 0.9

/** Evaluates a loan proposal by the share of the wage, the fee and the clauses. */
export function evaluateLoanOffer(
  offer: TransferOffer,
  player: Player,
  sellingClub: Club,
): TransferResponse {
  const loan = offer.loan
  if (!loan) {
    return { decision: 'rejected', reason: localized('transfers.reasons.missingLoanTerms') }
  }

  const { purchase } = loan
  const askingPrice = getAskingPrice(player, sellingClub)
  const isPriceFair = !purchase || purchase.fee >= askingPrice * MIN_PURCHASE_SHARE
  const salaryShare = Math.max(0, Math.min(1, loan.salaryShare))
  const ageBonus = player.age <= 22 && sellingClub.aiProfile.type === 'developer' ? 0.2 : 0
  const effectiveScore =
    salaryShare +
    ageBonus +
    (offer.fee > 0 ? LOAN_SCORES.fee : 0) +
    (loan.noEarlyReturn ? LOAN_SCORES.noEarlyReturn : 0) +
    (purchase ? LOAN_SCORES[purchase.type] : 0)

  if (effectiveScore < LOAN_SCORE_NEGOTIABLE) {
    return { decision: 'rejected', reason: localized('transfers.reasons.loanNotAttractive') }
  }
  const isShareFair = effectiveScore >= LOAN_SCORE_ACCEPTED
  if (isShareFair && isPriceFair) return { decision: 'accepted' }
  return {
    decision: 'countered',
    counterOffer: {
      ...offer,
      loan: {
        ...loan,
        salaryShare: isShareFair ? salaryShare : Math.max(0.6, salaryShare),
        ...(purchase && !isPriceFair ? { purchase: { ...purchase, fee: askingPrice } } : {}),
      },
      status: 'pending',
    },
    reason: localized(
      isPriceFair ? 'transfers.reasons.loanWageShare' : 'transfers.reasons.loanPurchaseFee',
    ),
  }
}

/** Sends the player back to his owner. Leaves the squads and the player as they were given. */
export function returnBorrowedPlayer(
  player: Player,
  owner: Club,
  borrower: Club,
  date: string,
): { player: Player; owner: Club; borrower: Club; record: TransferRecord } {
  const today = toCareerDateKey(date)
  const returned: Player = { ...player, clubId: owner.id }
  delete returned.loan
  return {
    player: returned,
    owner: { ...owner, playerIds: [...new Set([...owner.playerIds, player.id])] },
    borrower: { ...borrower, playerIds: borrower.playerIds.filter((id) => id !== player.id) },
    record: {
      id: `loan_return_${player.id}_${today}`,
      playerId: player.id,
      fromClubId: borrower.id,
      toClubId: owner.id,
      type: 'loan',
      fee: 0,
      date: today,
    },
  }
}

export interface ExpiredLoansResult {
  players: Player[]
  clubs: Club[]
  returnedLoanIds: string[]
  records: TransferRecord[]
}

/**
 * Returns loaned players to their parent club once `loan.endDate <= currentDate`.
 */
export function processExpiredLoans(
  activeLoans: LoanDeal[],
  players: Player[],
  clubs: Club[],
  currentDate: string,
): ExpiredLoansResult {
  const currentKey = toCareerDateKey(currentDate)
  const playerMap = new Map(players.map((player) => [player.id, player]))
  const clubMap = new Map(clubs.map((club) => [club.id, club]))
  const returnedLoanIds: string[] = []
  const records: TransferRecord[] = []

  for (const loan of activeLoans) {
    if (compareCareerDates(loan.endDate, currentKey) > 0) continue
    const player = playerMap.get(loan.playerId)
    const parentClub = clubMap.get(loan.fromClubId)
    const borrowingClub = clubMap.get(loan.toClubId)
    if (!player || !parentClub || !borrowingClub) continue
    if (player.clubId !== borrowingClub.id) continue
    // The same club may borrow him again: only the loan in progress sends him back
    if (player.loan && compareCareerDates(player.loan.loanUntil, loan.endDate) !== 0) continue

    const result = returnBorrowedPlayer(player, parentClub, borrowingClub, currentKey)
    playerMap.set(player.id, result.player)
    clubMap.set(parentClub.id, result.owner)
    clubMap.set(borrowingClub.id, result.borrower)
    returnedLoanIds.push(loan.id)
    records.push({ ...result.record, id: `loan_return_${loan.id}_${currentKey}` })
  }

  return {
    players: Array.from(playerMap.values()),
    clubs: Array.from(clubMap.values()),
    returnedLoanIds,
    records,
  }
}
