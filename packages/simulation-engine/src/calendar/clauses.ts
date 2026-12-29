import type {
  Club,
  Competition,
  InboxMessage,
  Match,
  Player,
  TransferObligation,
  TransferOffer,
} from '@eleven/shared-types'
import { planReachedBonuses } from '../transfer/clauses'
import { planResales, type Resale } from '../transfer/resales'
import { negotiationCurrency } from '../finance/currency'
import { clubRef, localized, playerRef } from '../utils/localized'

const OBLIGATIONS_ROUTE = '/game/transfers?tab=obligations'

export interface WeekClausesInput {
  saveId: string
  managedClubId: string
  date: string
  clubs: Club[]
  players: Player[]
  offers: TransferOffer[]
  obligations: TransferObligation[]
  competitions: Competition[]
  matches: Match[]
  canRegister?: (club: Club) => boolean
}

export interface WeekClauses {
  /** Debts created this week by bonuses, resales and sell-ons. */
  obligations: TransferObligation[]
  resales: Resale[]
  messages: InboxMessage[]
}

/** Charges the clauses of past sales: bonuses whose goal was reached and shares of resales. */
export function planWeekClauses(input: WeekClausesInput): WeekClauses {
  const { managedClubId, date } = input
  const players = new Map(input.players.map((player) => [player.id, player]))
  const clubs = new Map(input.clubs.map((club) => [club.id, club]))
  const clubOf = (id: string) => clubRef(clubs.get(id) ?? { id, name: id })
  const playerOf = (id: string) => playerRef(players.get(id) ?? { id, name: id })
  const message = (id: string, text: InboxMessage['text']): InboxMessage => ({
    id: `inbox_${id}`,
    clubId: managedClubId,
    date,
    category: 'transfer',
    text,
    read: false,
    actionRoute: OBLIGATIONS_ROUTE,
  })

  const bonuses = planReachedBonuses(input)
  const resales = planResales({ ...input, obligations: [...input.obligations, ...bonuses] })

  const bonusMessages = bonuses.flatMap((bonus) => {
    const receives = bonus.creditorClubId === managedClubId
    if (!receives && bonus.debtorClubId !== managedClubId) return []
    const params = {
      player: playerOf(bonus.playerId),
      club: clubOf(receives ? bonus.debtorClubId : bonus.creditorClubId),
      value: { money: bonus.originalFee },
      date: { date: bonus.installments[0]!.dueDate },
    }
    return [
      message(bonus.id, {
        title: localized(`news.transferBonus.${receives ? 'receive' : 'pay'}`, params),
        subtitle: localized(`news.transferBonus.${bonus.origin}`, params),
        body: localized(`news.transferBonus.${receives ? 'receiveBody' : 'payBody'}`, params),
      }),
    ]
  })

  const resaleMessages = resales.flatMap(({ offer, seller, buyer, sellOn }) => {
    const origin = input.offers
      .filter((sale) => sale.playerId === offer.playerId && sale.fromClubId === seller.id)
      .some((sale) => sale.sellOnClause && sale.toClubId === managedClubId)
    if (!origin) return []
    const params = {
      player: playerOf(offer.playerId),
      from: clubOf(seller.id),
      to: clubOf(buyer.id),
      fee: { money: offer.fee, currency: negotiationCurrency(seller, buyer) },
      value: { money: sellOn?.originalFee ?? 0 },
    }
    return [
      message(offer.id, {
        title: localized('news.resale.title', params),
        subtitle: localized('news.resale.subtitle', params),
        body: localized(sellOn ? 'news.resale.profit' : 'news.resale.noProfit', params),
      }),
    ]
  })

  return {
    obligations: [
      ...bonuses,
      ...resales.flatMap(({ obligation, sellOn }) => (sellOn ? [obligation, sellOn] : [obligation])),
    ],
    resales,
    messages: [...bonusMessages, ...resaleMessages],
  }
}
