import type {
  Club,
  Competition,
  Match,
  Player,
  PositionCode,
  TransferBonusId,
  TransferInstallment,
  TransferObligation,
  TransferOffer,
} from '@eleven/shared-types'
import { getContinentalSpots } from '../competition/continental'
import { calculateStandings } from '../competition/standings'
import { getMainPosition } from '../match/strength'
import { historyBySeason, sumHistory } from '../season/playerRecords'
import { rescaleSchedule } from './budget'
import { addCareerDays, compareCareerDates, toCareerDateKey } from './dates'
import { buildObligationFromTransfer } from './obligations'
import { TRANSFER_BONUSES, bonusValue, contractEndOf } from './terms'

export const BONUS_GOALS = 15

const BONUS_IDS = Object.keys(TRANSFER_BONUSES) as TransferBonusId[]
/** The buyer has this long to pay a bonus after the goal is reached. */
const DAYS_TO_PAY_BONUS = 30

/** Chance of scoring enough goals for a player without a season that shows it. */
const GOALS_CHANCE: Partial<Record<PositionCode, number>> = {
  ST: 0.3,
  CF: 0.3,
  LW: 0.2,
  RW: 0.2,
  CAM: 0.08,
  LM: 0.08,
  RM: 0.08,
}
const MIN_GOALS_CHANCE = 0.01
const PROVEN_SCORER_CHANCE = 0.6

type Clauses = Pick<TransferOffer, 'bonuses' | 'sellOnClause'>

function goalsChance(player: Player): number {
  const lastSeasons = historyBySeason(player.history).slice(0, 2)
  const best = Math.max(0, ...lastSeasons.map(({ entries }) => sumHistory(entries).goals))
  if (best >= BONUS_GOALS) return PROVEN_SCORER_CHANCE
  const usual = GOALS_CHANCE[getMainPosition(player)] ?? MIN_GOALS_CHANCE
  return Math.max(usual, (best / BONUS_GOALS) * PROVEN_SCORER_CHANCE)
}

function continentalChance({ reputation }: Club): number {
  if (reputation >= 85) return 0.6
  if (reputation >= 75) return 0.35
  return reputation >= 65 ? 0.15 : 0.05
}

/** Expected profit of a later sale, as a share of the fee: only the young are bought to be resold. */
function resaleProfit({ age }: Player): number {
  if (age <= 21) return 0.4
  if (age <= 24) return 0.25
  return age <= 27 ? 0.1 : 0.03
}

/** What the clauses are likely to cost the buyer. */
export function expectedClauseCost(
  offer: Clauses & Pick<TransferOffer, 'fee'>,
  player: Player,
  buyer: Club,
): number {
  const chances = { championsLeague: continentalChance(buyer), goals15: goalsChance(player) }
  const bonuses = BONUS_IDS.reduce(
    (sum, id) => sum + bonusValue(offer.bonuses, id) * chances[id],
    0,
  )
  return bonuses + ((offer.sellOnClause ?? 0) / 100) * offer.fee * resaleProfit(player)
}

/** The season in progress of a player being sold, whose goals do not count for the buyer. */
export function goalsBeforeTransfer(
  player: Player,
): NonNullable<TransferOffer['goalsBeforeTransfer']> {
  const [last] = historyBySeason(player.history)
  return { seasonId: last?.seasonId ?? '', goals: last ? sumHistory(last.entries).goals : 0 }
}

function bonusObligationId(offerId: string, bonus: TransferBonusId): string {
  return `obl_bonus_${offerId}_${bonus}`
}

function isSale(offer: TransferOffer): boolean {
  return offer.type === 'permanent' && offer.status === 'accepted' && Boolean(offer.toClubId)
}

/** The deal that brought the player to his current club, if a sale did. */
export function getLatestSale(
  offers: TransferOffer[],
  player: Pick<Player, 'id' | 'clubId'>,
): TransferOffer | undefined {
  const latest = offers
    .filter(
      (offer) =>
        offer.playerId === player.id &&
        offer.type === 'permanent' &&
        offer.status === 'accepted' &&
        // Until the contract ends, he still belongs to who bought him before
        (!offer.preContract || offer.fromClubId === player.clubId),
    )
    .sort((a, b) => compareCareerDates(a.date, b.date))
    .at(-1)
  return latest && isSale(latest) && latest.fromClubId === player.clubId ? latest : undefined
}

export interface ActiveClause {
  id: string
  offer: TransferOffer
  type: TransferBonusId | 'sellOn'
  /** Money of a bonus, or the percentage of a sell-on. */
  value: number
  /** The bonuses are for the first contract of the player. */
  expiresAt?: string
}

/** Clauses of completed sales that may still bring money. */
export function getActiveClauses(
  offers: TransferOffer[],
  players: Player[],
  obligations: TransferObligation[],
  date: string,
): ActiveClause[] {
  const playersById = new Map(players.map((player) => [player.id, player]))
  const settled = new Set(obligations.map(({ id }) => id))
  return offers
    .filter((offer) => isSale(offer) && (offer.bonuses || offer.sellOnClause))
    .flatMap((offer) => {
      const player = playersById.get(offer.playerId)
      if (!player || player.retired || getLatestSale(offers, player)?.id !== offer.id) return []
      const expiresAt = contractEndOf(offer)
      const clauses: ActiveClause[] = BONUS_IDS.filter(
        (id) =>
          bonusValue(offer.bonuses, id) > 0 &&
          !settled.has(bonusObligationId(offer.id, id)) &&
          compareCareerDates(expiresAt, date) >= 0,
      ).map((id) => ({
        id: bonusObligationId(offer.id, id),
        offer,
        type: id,
        value: bonusValue(offer.bonuses, id),
        expiresAt,
      }))
      if (offer.sellOnClause) {
        clauses.push({
          id: `sellon_${offer.id}`,
          offer,
          type: 'sellOn',
          value: offer.sellOnClause,
        })
      }
      return clauses
    })
}

function scoredEnough(offer: TransferOffer, player: Player): boolean {
  const saleYear = toCareerDateKey(offer.date).slice(0, 4)
  const before = offer.goalsBeforeTransfer
  return historyBySeason(player.history).some(({ seasonId, entries }) => {
    const forBuyer = entries.filter(({ clubId }) => clubId === offer.fromClubId)
    if (forBuyer.length === 0) return false
    const { goals } = sumHistory(forBuyer)
    // Sales of older saves did not record the goals, so only the next seasons count
    if (!before) return seasonId > saleYear && goals >= BONUS_GOALS
    // Lines of older saves mix the goals of every club of the season
    const isMixed = forBuyer.some(({ competitionId }) => !competitionId)
    const earlier = isMixed && before.seasonId === seasonId ? before.goals : 0
    return seasonId >= before.seasonId && goals - earlier >= BONUS_GOALS
  })
}

/** Whether the buyer finished a league, after the sale, in a place that leads to a continental one. */
function qualified(offer: TransferOffer, competitions: Competition[], matches: Match[]): boolean {
  return competitions.some((league) => {
    const spots = getContinentalSpots(league)
    if (spots === 0 || !league.clubIds.includes(offer.fromClubId)) return false
    const played = matches.filter((match) => match.competitionId === league.id)
    if (played.length === 0 || played.some((match) => match.status !== 'simulated')) return false
    const end = played.reduce((last, { date }) => (date > last ? date : last), '')
    if (compareCareerDates(end, offer.date) < 0) return false
    return calculateStandings(played, league.clubIds, league.rules.pointsForWin)
      .slice(0, spots)
      .some(({ clubId }) => clubId === offer.fromClubId)
  })
}

function clauseObligation(
  offer: TransferOffer,
  id: string,
  origin: NonNullable<TransferObligation['origin']>,
  schedule: TransferInstallment[],
  date: string,
): TransferObligation {
  const fee = schedule.reduce((sum, { amount }) => sum + amount, 0)
  return {
    ...buildObligationFromTransfer(
      { ...offer, fee, paymentSchedule: schedule },
      `transfer_${offer.id}`,
      date,
    ),
    id,
    origin,
  }
}

export interface ReachedBonusesInput {
  offers: TransferOffer[]
  players: Player[]
  obligations: TransferObligation[]
  competitions: Competition[]
  matches: Match[]
  date: string
}

/** Debts of the bonuses whose goal was reached. Each one is paid a single time. */
export function planReachedBonuses(input: ReachedBonusesInput): TransferObligation[] {
  const { offers, players, obligations, competitions, matches, date } = input
  const playersById = new Map(players.map((player) => [player.id, player]))
  return getActiveClauses(offers, players, obligations, date).flatMap(({ id, offer, type, value }) => {
    if (type === 'sellOn') return []
    const reached =
      type === 'goals15'
        ? scoredEnough(offer, playersById.get(offer.playerId)!)
        : qualified(offer, competitions, matches)
    if (!reached) return []
    const dueDate = addCareerDays(date, DAYS_TO_PAY_BONUS)
    return [clauseObligation(offer, id, type, [{ id: `inst_${id}`, amount: value, dueDate }], date)]
  })
}

/**
 * What the club selling the player owes to the club it bought him from: a percentage of the
 * profit, paid on the same dates as the sale.
 */
export function buildSellOnObligation(
  offers: TransferOffer[],
  player: Pick<Player, 'id' | 'clubId'>,
  sale: { fee: number; schedule: TransferInstallment[]; date: string },
): TransferObligation | undefined {
  const purchase = getLatestSale(offers, player)
  if (!purchase?.sellOnClause) return undefined
  const amount = Math.round(((sale.fee - purchase.fee) * purchase.sellOnClause) / 100)
  if (amount <= 0 || sale.schedule.length === 0) return undefined
  const id = `obl_sellon_${purchase.id}`
  const schedule = rescaleSchedule(sale.schedule, amount)
    .filter((installment) => installment.amount > 0)
    .map((installment, index) => ({ ...installment, id: `inst_${id}_${index + 1}` }))
  return clauseObligation(purchase, id, 'sellOn', schedule, sale.date)
}
