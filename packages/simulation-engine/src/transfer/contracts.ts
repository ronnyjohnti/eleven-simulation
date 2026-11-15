import type {
  Club,
  LoanDeal,
  Player,
  TransferOffer,
  TransferRecord,
  TransferResponse,
} from '@eleven/shared-types'
import { addCareerMonths, compareCareerDates, toCareerDateKey } from './dates'

export interface ContractRenewalResult {
  accepted: boolean
  reason?: string
  requestedSalary?: number
  newContractUntil?: string
}

/**
 * Evaluates a player's willingness to sign a contract renewal with their current club.
 */
export function evaluateContractRenewal(
  player: Player,
  club: Club,
  offeredSalary: number,
  contractYears: number,
  currentDate: string,
): ContractRenewalResult {
  if (!Number.isFinite(offeredSalary) || offeredSalary <= 0) {
    return { accepted: false, reason: 'Offered salary must be positive' }
  }
  if (!Number.isInteger(contractYears) || contractYears < 1 || contractYears > 5) {
    return { accepted: false, reason: 'Contract duration must be between 1 and 5 years' }
  }

  const baseExpected = Math.max(player.salary, Math.round(player.value * 0.008))
  const repDiscount = club.reputation >= 80 ? 0.92 : 1.0
  const moraleFactor = player.morale < 40 ? 1.15 : player.morale >= 80 ? 0.95 : 1.0
  const requestedSalary = Math.max(1000, Math.round(baseExpected * repDiscount * moraleFactor))

  if (offeredSalary >= Math.round(requestedSalary * 0.95)) {
    const startKey = toCareerDateKey(currentDate)
    const newContractUntil = addCareerMonths(startKey, contractYears * 12)
    return {
      accepted: true,
      newContractUntil,
    }
  }

  return {
    accepted: false,
    reason: 'Offered salary is below the player expectation',
    requestedSalary,
  }
}

/**
 * Evaluates a loan transfer proposal based on salary share and optional loan fee.
 */
export function evaluateLoanOffer(
  offer: TransferOffer,
  player: Player,
  sellingClub: Club,
): TransferResponse {
  const loan = offer.loan
  if (!loan) {
    return { decision: 'rejected', reason: 'Missing loan terms' }
  }

  const salaryShare = Math.max(0, Math.min(1, loan.salaryShare))
  const ageBonus = player.age <= 22 && sellingClub.aiProfile.type === 'developer' ? 0.2 : 0
  const effectiveScore = salaryShare + ageBonus + (offer.fee > 0 ? 0.15 : 0)

  if (effectiveScore >= 0.5) {
    return { decision: 'accepted' }
  }
  if (effectiveScore >= 0.25) {
    return {
      decision: 'countered',
      counterOffer: {
        ...offer,
        loan: { ...loan, salaryShare: 0.6 },
        status: 'pending',
      },
      reason: 'Club expects higher wage coverage for the loan',
    }
  }
  return { decision: 'rejected', reason: 'Loan terms are not attractive' }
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
  const playerMap = new Map(players.map((p) => [p.id, { ...p }]))
  const clubMap = new Map(
    clubs.map((c) => [c.id, { ...c, playerIds: [...c.playerIds] }]),
  )
  const returnedLoanIds: string[] = []
  const records: TransferRecord[] = []

  for (const loan of activeLoans) {
    if (compareCareerDates(loan.endDate, currentKey) > 0) continue
    const player = playerMap.get(loan.playerId)
    const parentClub = clubMap.get(loan.fromClubId)
    const borrowingClub = clubMap.get(loan.toClubId)
    if (!player || !parentClub || !borrowingClub) continue
    if (player.clubId !== borrowingClub.id) continue

    player.clubId = parentClub.id
    borrowingClub.playerIds = borrowingClub.playerIds.filter((id) => id !== player.id)
    if (!parentClub.playerIds.includes(player.id)) {
      parentClub.playerIds.push(player.id)
    }

    returnedLoanIds.push(loan.id)
    records.push({
      id: `loan_return_${loan.id}_${currentKey}`,
      playerId: player.id,
      fromClubId: borrowingClub.id,
      toClubId: parentClub.id,
      type: 'loan',
      fee: 0,
      date: currentKey,
    })
  }

  return {
    players: Array.from(playerMap.values()),
    clubs: Array.from(clubMap.values()),
    returnedLoanIds,
    records,
  }
}
