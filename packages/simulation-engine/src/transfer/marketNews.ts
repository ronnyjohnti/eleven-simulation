import type { Club, Competition, InboxMessage, Player } from '@eleven/shared-types'
import { currentSeasonCompetitions } from '../competition/currentSeason'
import { clubRef, localized, playerRef } from '../utils/localized'
import type { ClubDeal } from './clubMarket'
import { negotiationCurrency } from '../finance/currency'
import { toCareerDateKey } from './dates'

/** Only deals worth this much of the most expensive player of the league make the news. */
const NEWSWORTHY = 0.12
const OTHER_DEALS = 4

/** The biggest deal of the week in the league of the manager, with the others below it. */
export function describeClubMarket(
  deals: ClubDeal[],
  context: {
    managedClubId: string
    date: string
    clubs: Map<string, Club>
    players: Map<string, Player>
    competitions: Competition[]
  },
): InboxMessage | null {
  if (deals.length === 0) return null
  const { managedClubId, date, clubs } = context
  const league = currentSeasonCompetitions(context.competitions).find(
    ({ type, clubIds }) => type === 'league' && clubIds.includes(managedClubId),
  )
  if (!league) return null
  const rivals = new Set(league.clubIds)
  const known = deals
    .filter(({ record }) => rivals.has(record.fromClubId) || rivals.has(record.toClubId))
    .sort((a, b) => b.record.fee - a.record.fee)
  const [main, ...others] = known
  let highest = 0
  for (const { clubId, value } of context.players.values()) {
    if (clubId && rivals.has(clubId) && value > highest) highest = value
  }
  if (!main || main.record.fee < highest * NEWSWORTHY) return null

  const clubOf = (id: string) => clubRef(clubs.get(id) ?? { id, name: id })
  const params = {
    player: playerRef(main.player),
    from: clubOf(main.record.fromClubId),
    to: clubOf(main.record.toClubId),
    fee: {
      money: main.record.fee,
      currency: negotiationCurrency(
        clubs.get(main.record.fromClubId),
        clubs.get(main.record.toClubId),
      ),
    },
  }
  const list = others
    .slice(0, OTHER_DEALS)
    .map(({ player, record }) => ({
      text: localized('news.clubDeal.item', {
        player: playerRef(player),
        from: clubOf(record.fromClubId),
        to: clubOf(record.toClubId),
      }),
    }))
  return {
    id: `inbox_market_${toCareerDateKey(date)}`,
    clubId: managedClubId,
    date,
    category: 'transfer',
    text: {
      title: localized('news.clubDeal.title', params),
      subtitle: localized('news.clubDeal.subtitle', params),
      body: list.length
        ? localized('news.clubDeal.others', { ...params, deals: { list } })
        : localized('news.clubDeal.body', params),
    },
    read: false,
    actionRoute: '/game/transfers?tab=history&scope=league',
  }
}
