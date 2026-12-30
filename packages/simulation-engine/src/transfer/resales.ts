import type {
  Club,
  Player,
  TransferObligation,
  TransferOffer,
  TransferRecord,
} from '@eleven/shared-types'
import { SeededRandom } from '../utils/rng'
import { yearlySchedule } from './ai-market'
import { canAffordOffer } from './budget'
import { buildSellOnObligation, getLatestSale } from './clauses'
import {
  addCareerDays,
  addCareerMonths,
  compareCareerDates,
  hashSeed,
  toCareerDateKey,
} from './dates'
import {
  buildObligationFromTransfer,
  createDefaultPaymentSchedule,
  getClubTransferBan,
} from './obligations'
import { withoutContractTerms } from './terms'

/** A club keeps who it bought at least this long before selling. */
const MIN_DAYS_AT_CLUB = 180
/** Only the weeks of an open window count, about a third of the year. */
const WEEKLY_RESALE_CHANCE = 0.06
const MIN_FEE_RATIO = 0.9
const FEE_RATIO_RANGE = 0.35

export interface ResalesInput {
  saveId: string
  managedClubId: string
  date: string
  clubs: Club[]
  players: Player[]
  offers: TransferOffer[]
  obligations: TransferObligation[]
  /** Whether the transfer window of the club is open. */
  canRegister?: (club: Club) => boolean
}

export interface Resale {
  player: Player
  seller: Club
  buyer: Club
  record: TransferRecord
  /** The deal in the same form as any other, so the next sale starts from its fee. */
  offer: TransferOffer
  obligation: TransferObligation
  sellOn?: TransferObligation
}

/**
 * Sales between clubs of the computer of players that carry a sell-on clause. The rest of
 * the market leaves these players out, as the clause has to be charged.
 */
export function planResales(input: ResalesInput): Resale[] {
  const { managedClubId, offers } = input
  const today = toCareerDateKey(input.date)
  const clubs = new Map(input.clubs.map((club) => [club.id, club]))
  const obligations = [...input.obligations]
  const negotiated = new Set(
    offers
      .filter(({ status }) => status === 'pending' || status === 'countered')
      .map(({ playerId }) => playerId),
  )
  const withClause = new Set(offers.filter((o) => o.sellOnClause).map((o) => o.playerId))

  return input.players.flatMap((player) => {
    if (!withClause.has(player.id) || player.retired || player.loan) return []
    if (player.preContract || negotiated.has(player.id)) return []
    const purchase = getLatestSale(offers, player)
    const seller = clubs.get(player.clubId ?? '')
    if (!purchase?.sellOnClause || !seller || seller.id === managedClubId) return []
    if (compareCareerDates(addCareerDays(purchase.date, MIN_DAYS_AT_CLUB), today) > 0) return []
    const rng = new SeededRandom(hashSeed(`${input.saveId}:${player.id}:resale:${today}`))
    if (rng.next() >= WEEKLY_RESALE_CHANCE) return []

    const fee = Math.max(
      10_000,
      Math.round(player.value * (MIN_FEE_RATIO + rng.next() * FEE_RATIO_RANGE)),
    )
    const id = `resale_${today}_${player.id}`
    const terms: TransferOffer = {
      id,
      playerId: player.id,
      fromClubId: '',
      toClubId: seller.id,
      type: 'permanent',
      fee,
      salary: Math.round(player.salary * (1.1 + rng.next() * 0.3)),
      contractYears: rng.nextInt(2, 4),
      status: 'accepted',
      date: today,
    }
    const candidates = rng.shuffle(
      [...clubs.values()].filter(
        (club) =>
          club.id !== seller.id &&
          club.id !== managedClubId &&
          (input.canRegister?.(club) ?? true) &&
          !getClubTransferBan(obligations, club.id).active,
      ),
    )
    const schedules = [
      createDefaultPaymentSchedule(fee, today, `inst_${id}`),
      yearlySchedule(fee, today, id),
    ]
    for (const buyer of candidates) {
      const paymentSchedule = schedules.find((schedule) =>
        canAffordOffer(buyer, obligations, { ...terms, paymentSchedule: schedule }),
      )
      if (!paymentSchedule) continue

      const offer = { ...terms, fromClubId: buyer.id, paymentSchedule }
      const recordId = `transfer_${id}`
      const obligation = buildObligationFromTransfer(offer, recordId, today)
      const sellOn = buildSellOnObligation(offers, player, {
        fee,
        schedule: paymentSchedule,
        date: today,
      })
      obligations.push(obligation, ...(sellOn ? [sellOn] : []))
      const updatedSeller = {
        ...seller,
        playerIds: seller.playerIds.filter((playerId) => playerId !== player.id),
      }
      const updatedBuyer = { ...buyer, playerIds: [...new Set([...buyer.playerIds, player.id])] }
      clubs.set(seller.id, updatedSeller)
      clubs.set(buyer.id, updatedBuyer)
      return [
        {
          player: {
            ...withoutContractTerms(player),
            clubId: buyer.id,
            salary: offer.salary,
            contractUntil: addCareerMonths(today, offer.contractYears * 12),
          },
          seller: updatedSeller,
          buyer: updatedBuyer,
          record: {
            id: recordId,
            playerId: player.id,
            fromClubId: seller.id,
            toClubId: buyer.id,
            type: 'permanent' as const,
            fee,
            date: today,
          },
          offer,
          obligation,
          ...(sellOn ? { sellOn } : {}),
        },
      ]
    }
    return []
  })
}
