import type {
  Club,
  LoanDeal,
  Player,
  PlayerLoan,
  TransferInstallment,
  TransferObligation,
  TransferOffer,
  TransferRecord,
} from '@eleven/shared-types'
import { calculateAbility } from '../match/strength'
import { canAffordOffer } from './budget'
import { buildSellOnObligation, goalsBeforeTransfer } from './clauses'
import { addCareerMonths, compareCareerDates, toCareerDateKey } from './dates'
import { buildObligationFromTransfer, createDefaultPaymentSchedule } from './obligations'
import { withoutContractTerms } from './terms'

/** The clubs may discuss a sale or a longer loan in the last months of the loan. */
export const LOAN_TALKS_MONTHS = 2
/** Contract that the player signs when his club uses the price agreed in the loan. */
export const LOAN_PURCHASE_YEARS = 3
/** A club of the computer uses its option while the price is up to this many times the value. */
const MAX_OPTION_RATIO = 1.1

/** What the player, as he was before the deal, carries while he plays for who borrowed him. */
export function loanOfDeal(deal: LoanDeal, player?: Player): PlayerLoan {
  // More time in the same club is still the same loan
  const isExtension = player && isBorrowed(player) && player.clubId === deal.toClubId
  const abilityAtStart = isExtension
    ? player.loan?.abilityAtStart
    : player && Math.round(calculateAbility(player))
  return {
    loanedFromClubId: deal.fromClubId,
    loanUntil: deal.endDate,
    wageSharePercentage: Math.round(Math.max(0, Math.min(1, deal.salaryShare)) * 100),
    ...(deal.purchase ? { purchase: { ...deal.purchase } } : {}),
    ...(deal.noEarlyReturn ? { noEarlyReturn: true } : {}),
    ...(abilityAtStart === undefined ? {} : { abilityAtStart }),
  }
}

/** The club that borrowed a player cannot sell, lend or release him. */
export function isBorrowed(player: Player): boolean {
  return Boolean(player.loan && player.loan.loanedFromClubId !== player.clubId)
}

/** The club with which the player has his contract, even while he plays for another one. */
export const ownerIdOf = (player: Player): string | null =>
  isBorrowed(player) ? player.loan!.loanedFromClubId : player.clubId

/** First day in which the club that borrowed the player may ask for more time or for his price. */
export const loanTalksOpenOn = ({ loanUntil }: PlayerLoan): string =>
  addCareerMonths(loanUntil, -LOAN_TALKS_MONTHS)

export function canDiscussLoan(player: Player, clubId: string, date: string): boolean {
  if (!player.loan || !isBorrowed(player) || player.clubId !== clubId) return false
  // The sale is already agreed
  if (player.loan.purchase?.type === 'obligation') return false
  return compareCareerDates(date, loanTalksOpenOn(player.loan)) >= 0
}

/** Why the club that borrowed the player cannot send him back now, if it cannot. */
export function earlyReturnBlock({ loan }: Player): 'clause' | 'obligation' | undefined {
  if (loan?.purchase?.type === 'obligation') return 'obligation'
  return loan?.noEarlyReturn ? 'clause' : undefined
}

/** Payment of the price that a loan makes the club pay at its end. */
export const obligationSchedule = (
  { fee }: { fee: number },
  endDate: string,
  id: string,
): TransferInstallment[] => [{ id: `inst_${id}`, amount: fee, dueDate: toCareerDateKey(endDate) }]

export interface LoanPurchaseResult {
  player: Player
  record: TransferRecord
  /** The deal in the same form as any other, so that the next sale starts from its price. */
  offer: TransferOffer
  obligations: TransferObligation[]
}

/** The player stays for the price agreed in the loan, with the same wage and a new contract. */
export function buyBorrowedPlayer(
  player: Player,
  offers: TransferOffer[],
  date: string,
): LoanPurchaseResult {
  const { purchase, loanedFromClubId } = player.loan!
  const today = toCareerDateKey(date)
  const id = `loan_purchase_${player.id}_${today}`
  const fee = purchase!.fee
  const schedule = createDefaultPaymentSchedule(fee, today, `inst_${id}`)
  const offer: TransferOffer = {
    id,
    playerId: player.id,
    fromClubId: player.clubId!,
    toClubId: loanedFromClubId,
    type: 'permanent',
    fee,
    salary: player.salary,
    contractYears: LOAN_PURCHASE_YEARS,
    status: 'accepted',
    date: today,
    paymentSchedule: schedule,
    goalsBeforeTransfer: goalsBeforeTransfer(player),
  }
  const record: TransferRecord = {
    id: `transfer_${id}`,
    playerId: player.id,
    fromClubId: loanedFromClubId,
    toClubId: player.clubId!,
    type: 'permanent',
    fee,
    date: today,
  }
  const bought: Player = {
    ...withoutContractTerms(player),
    contractUntil: addCareerMonths(today, LOAN_PURCHASE_YEARS * 12),
  }
  delete bought.loan
  // The debt of an obligation begins with the loan, so that the budget counts on it
  const sellOn =
    purchase!.type === 'option'
      ? buildSellOnObligation(
          offers.filter(({ playerId }) => playerId === player.id),
          { id: player.id, clubId: loanedFromClubId },
          { fee, schedule, date: today },
        )
      : undefined
  return {
    player: bought,
    record,
    offer,
    obligations:
      purchase!.type === 'option'
        ? [buildObligationFromTransfer(offer, record.id, today), ...(sellOn ? [sellOn] : [])]
        : [],
  }
}

export interface LoanPurchasesInput {
  managedClubId: string
  date: string
  players: Player[]
  clubs: Club[]
  offers: TransferOffer[]
  obligations: TransferObligation[]
}

/** Loans that end with a sale: the ones that oblige to it and the options the computer uses. */
export function planLoanPurchases(input: LoanPurchasesInput): LoanPurchaseResult[] {
  const { managedClubId, date } = input
  const clubs = new Map(input.clubs.map((club) => [club.id, club]))
  const obligations = [...input.obligations]
  return input.players.flatMap((player) => {
    const { loan } = player
    if (!loan?.purchase || !isBorrowed(player) || compareCareerDates(loan.loanUntil, date) > 0) {
      return []
    }
    const buyer = clubs.get(player.clubId ?? '')
    if (!buyer || !clubs.has(loan.loanedFromClubId)) return []
    const result = buyBorrowedPlayer(player, input.offers, date)
    const uses =
      loan.purchase.type === 'obligation' ||
      (buyer.id !== managedClubId &&
        loan.purchase.fee <= player.value * MAX_OPTION_RATIO &&
        canAffordOffer(buyer, obligations, result.offer))
    if (!uses) return []
    obligations.push(...result.obligations)
    return [result]
  })
}

/** Part of the wage that the club pays, from 0 to 1: during a loan, two clubs may share it. */
export function wageShareOf(player: Player, clubId: string): number {
  const { loan } = player
  if (!loan || !isBorrowed(player)) return 1
  const borrowerShare = Math.max(0, Math.min(100, loan.wageSharePercentage ?? 100)) / 100
  return loan.loanedFromClubId === clubId ? 1 - borrowerShare : borrowerShare
}

/** Weekly wage of the player that leaves the cash of the club. */
export const wagePaidBy = (player: Player, clubId: string) =>
  Math.round(player.salary * wageShareOf(player, clubId))

/** The squad and the players lent to other clubs, whose wages the club may still share. */
export const playersOnPayroll = (players: Player[], clubId: string) =>
  players.filter((player) => player.clubId === clubId || player.loan?.loanedFromClubId === clubId)

/** Players on the payroll of each club. */
export function payrollsByClub(players: Iterable<Player>): Map<string, Player[]> {
  const payrolls = new Map<string, Player[]>()
  for (const player of players) {
    const owner = isBorrowed(player) ? player.loan!.loanedFromClubId : undefined
    for (const clubId of [player.clubId, owner]) {
      if (!clubId) continue
      const payroll = payrolls.get(clubId)
      if (payroll) payroll.push(player)
      else payrolls.set(clubId, [player])
    }
  }
  return payrolls
}

/** Loans in progress. The player knows the terms, and the deal of the career only gives its id. */
export function loansInProgress(offers: TransferOffer[], players: Player[]): LoanDeal[] {
  const deals = offers.flatMap(({ status, type, loan }) =>
    status === 'accepted' && type === 'loan' && loan ? [loan] : [],
  )
  return players.flatMap((player): LoanDeal[] => {
    const { loan, clubId } = player
    if (!loan || !clubId || !isBorrowed(player)) return []
    const deal = deals.find(
      ({ playerId, toClubId, endDate }) =>
        playerId === player.id &&
        toClubId === clubId &&
        compareCareerDates(endDate, loan.loanUntil) === 0,
    )
    return [
      deal ?? {
        id: `loan_${player.id}`,
        playerId: player.id,
        fromClubId: loan.loanedFromClubId,
        toClubId: clubId,
        startDate: loan.loanUntil,
        endDate: loan.loanUntil,
        salaryShare: wageShareOf(player, clubId),
      },
    ]
  })
}

/** Offers that the club can still answer: the player is its own and did not leave meanwhile. */
export function offersForClub(
  offers: TransferOffer[],
  players: Player[],
  clubId: string,
): TransferOffer[] {
  const own = new Set(
    players.filter((player) => player.clubId === clubId && !isBorrowed(player)).map(({ id }) => id),
  )
  return offers.filter(
    (offer) => offer.status === 'pending' && offer.toClubId === clubId && own.has(offer.playerId),
  )
}
