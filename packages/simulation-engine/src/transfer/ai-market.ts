import type { Player, Club } from '@eleven/shared-types'
import type { TransferInstallment, TransferObligation, TransferOffer } from '@eleven/shared-types'
import { SeededRandom } from '../utils/rng'
import { canAffordOffer } from './budget'
import { isBorrowed } from './loans'
import { addCareerDays, addCareerMonths, hashSeed, toCareerDateKey } from './dates'

/** Chance of an offer in a week for a player the club put on the market. */
const LISTED_OFFER_CHANCE = 0.6
/** Everybody knows the club wants to sell, so the offers are lower. */
const LISTED_MIN_RATIO = 0.75
const LISTED_RATIO_RANGE = 0.35
/** A fee above the budget of the year is paid in this many yearly parts. */
const LISTED_INSTALLMENTS = 3
const LOAN_MONTHS = 12
/** Some borrowers ask for a price to keep the player, and a few commit to paying it. */
const LOAN_OPTION_CHANCE = 0.35
const LOAN_OBLIGATION_CHANCE = 0.1
/** A loan is for clubs up to this much bigger, where the player would still get minutes. */
const LOAN_REPUTATION_MARGIN = 5

/** Time passes by the week, so the buyers wait until a day in which the career stops. */
const DAYS_IN_WEEK = 7
const MAX_WEEKS_WAITING = 2

/** Buyers offer between 90% and 130% of the market value. */
const MIN_OFFER_RATIO = 0.9
const OFFER_RATIO_RANGE = 0.4

/** Nobody offers more than the price that takes the player at once. */
const clauseOf = (player: Player): number => player.releaseClause || Infinity

/**
 * Generate AI offers deterministically. Only clubs with type 'buyer' make offers, and only for
 * players whose market value they can pay.
 */
export function generateAIOffers(
  clubs: Club[],
  players: Player[],
  seed: number,
  date = new Date().toISOString(),
  managedClubId?: string,
  canRegister: (club: Club) => boolean = () => true,
): TransferOffer[] {
  const rng = new SeededRandom(seed)
  const offers: TransferOffer[] = []

  const buyers = clubs.filter((c) => c.aiProfile.type === 'buyer' && canRegister(c))

  // pick up to 5 random seller players as targets
  const clubIds = new Set<string | null>(clubs.map((club) => club.id))
  const sellerPlayers = players.filter(
    (player) => clubIds.has(player.clubId) && !isBorrowed(player) && !player.preContract,
  )

  const targets = managedClubId
    ? sellerPlayers.filter((player) => player.clubId === managedClubId)
    : sellerPlayers
  const buyersFor = (player: Player): Club[] => {
    const minFee = Math.max(10_000, Math.min(player.value * MIN_OFFER_RATIO, clauseOf(player)))
    return buyers.filter(
      (buyer) =>
        buyer.id !== player.clubId &&
        buyer.finances.balance >= minFee &&
        buyer.finances.transferBudget >= minFee,
    )
  }
  const wanted = rng
    .shuffle(targets)
    .filter((player) => buyersFor(player).length > 0)
    // A clause below the value is a bargain that nobody lets pass
    .sort((a, b) => Number(clauseOf(b) < b.value) - Number(clauseOf(a) < a.value))
    .slice(0, managedClubId ? 1 : 5)
  for (const player of wanted) {
    const seller = clubs.find((club) => club.id === player.clubId)
    if (!seller) continue
    const targetFee = Math.min(
      clauseOf(player),
      Math.round(player.value * (MIN_OFFER_RATIO + rng.next() * OFFER_RATIO_RANGE)),
    )
    const eligibleBuyers = buyersFor(player)
    const buyer = eligibleBuyers[rng.nextInt(0, eligibleBuyers.length - 1)]
    if (!buyer) continue
    const fee = Math.min(targetFee, buyer.finances.balance, buyer.finances.transferBudget)
    // occasionally skip to keep offer count low
    if (!managedClubId && rng.next() < 0.5) continue
    const patienceDays = rng.nextInt(1, MAX_WEEKS_WAITING) * DAYS_IN_WEEK
    const deadlineDate = new Date(new Date(date).getTime() + patienceDays * 24 * 60 * 60 * 1000).toISOString()
    offers.push({
      id: `ai_${seed}_${player.id}_${buyer.id}`,
      playerId: player.id,
      fromClubId: buyer.id,
      toClubId: seller.id,
      type: 'permanent',
      fee,
      salary: Math.round(player.salary * (1.1 + rng.next() * 0.3)),
      contractYears: rng.nextInt(2, 4),
      status: 'pending',
      date,
      patienceDays,
      responseDeadline: deadlineDate,
    })
  }

  return offers
}

/** Splits a fee the buyer cannot pay at once into yearly parts. */
export function yearlySchedule(fee: number, date: string, id: string): TransferInstallment[] {
  const part = Math.floor(fee / LISTED_INSTALLMENTS)
  return Array.from({ length: LISTED_INSTALLMENTS }, (_, index) => ({
    id: `inst_${id}_${index + 1}`,
    amount: index === 0 ? fee - part * (LISTED_INSTALLMENTS - 1) : part,
    dueDate: addCareerMonths(date, index * 12),
  }))
}

export interface ListedPlayerMarket {
  clubs: Club[]
  /** Listed players without a negotiation in progress. */
  players: Player[]
  obligations: TransferObligation[]
  seed: number
  date: string
  /** Whether the transfer window of the club is open. */
  canRegister?: (club: Club) => boolean
}

/** Offers for the players their club put on the market, by any club that can pay. */
export function generateListedPlayerOffers(input: ListedPlayerMarket): TransferOffer[] {
  const { clubs, players, obligations, date } = input
  const today = toCareerDateKey(date)
  const buyers = clubs.filter(input.canRegister ?? (() => true))
  return players.flatMap((player) => {
    const seller = clubs.find((club) => club.id === player.clubId)
    if (!seller || !player.listedFor?.length || isBorrowed(player) || player.preContract) return []
    const rng = new SeededRandom(hashSeed(`${input.seed}:${player.id}:listed`))
    if (rng.next() >= LISTED_OFFER_CHANCE) return []

    const type = player.listedFor[rng.nextInt(0, player.listedFor.length - 1)]!
    const patienceDays = rng.nextInt(1, MAX_WEEKS_WAITING) * DAYS_IN_WEEK
    const offerFrom = (buyer: Club): TransferOffer => ({
      id: `listed_${today}_${player.id}_${buyer.id}`,
      playerId: player.id,
      fromClubId: buyer.id,
      toClubId: seller.id,
      type: 'permanent',
      fee: 0,
      salary: player.salary,
      contractYears: 1,
      status: 'pending',
      date,
      patienceDays,
      responseDeadline: `${addCareerDays(today, patienceDays)}T00:00:00.000Z`,
    })

    if (type === 'loan') {
      const borrowers = buyers.filter(
        (club) =>
          club.id !== seller.id && club.reputation <= seller.reputation + LOAN_REPUTATION_MARGIN,
      )
      const borrower = borrowers[rng.nextInt(0, Math.max(0, borrowers.length - 1))]
      if (!borrower) return []
      const offer = offerFrom(borrower)
      const loan = {
        id: `loan_${offer.id}`,
        playerId: player.id,
        fromClubId: seller.id,
        toClubId: borrower.id,
        startDate: today,
        endDate: addCareerMonths(today, LOAN_MONTHS),
        salaryShare: rng.nextInt(5, 10) / 10,
      }
      const roll = rng.next()
      const fee = Math.round(player.value * (0.9 + rng.next() * 0.3))
      const canCommit =
        roll < LOAN_OBLIGATION_CHANCE &&
        canAffordOffer(borrower, obligations, {
          ...offer,
          fee,
          paymentSchedule: [{ id: `inst_${loan.id}`, amount: fee, dueDate: loan.endDate }],
        })
      const purchase = canCommit
        ? { purchase: { type: 'obligation' as const, fee } }
        : roll < LOAN_OBLIGATION_CHANCE + LOAN_OPTION_CHANCE
          ? { purchase: { type: 'option' as const, fee } }
          : {}
      return [{ ...offer, type: 'loan' as const, loan: { ...loan, ...purchase } }]
    }

    const fee = Math.max(
      10_000,
      Math.min(
        clauseOf(player),
        Math.round(player.value * (LISTED_MIN_RATIO + rng.next() * LISTED_RATIO_RANGE)),
      ),
    )
    const terms = {
      fee,
      salary: Math.round(player.salary * (1.1 + rng.next() * 0.3)),
      contractYears: rng.nextInt(2, 4),
    }
    for (const buyer of rng.shuffle(buyers.filter((club) => club.id !== seller.id))) {
      const offer = { ...offerFrom(buyer), ...terms }
      if (canAffordOffer(buyer, obligations, offer)) return [offer]
      const inParts = { ...offer, paymentSchedule: yearlySchedule(fee, today, offer.id) }
      if (canAffordOffer(buyer, obligations, inParts)) return [inParts]
    }
    return []
  })
}
