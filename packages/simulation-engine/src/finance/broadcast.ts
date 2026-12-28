import type {
  BroadcastDeal,
  Club,
  Competition,
  LeagueBroadcast,
  Standing,
} from '@eleven/shared-types'
import { baseCompetitionId } from '../competition/currentSeason'
import { addCareerMonths, hashSeed, toCareerDateKey } from '../transfer/dates'
import { localized } from '../utils/localized'
import { SeededRandom } from '../utils/rng'
import { competitionMoney } from './currency'
import type { PrizePayment } from './prizes'

const WEEKS = 52
/** Audience grows much faster than reputation: a few clubs bring most of the public. */
const AUDIENCE_WEIGHT = 4
const VALUE_VARIANCE = 0.1

const BROADCASTERS = ['Canal Arena', 'Rede Central', 'GolPlay', 'TV Horizonte', 'Esporte Max']

/** What a broadcaster may offer: short or long, and how much of it depends on the final table. */
const DEAL_KINDS = [
  { years: 1, value: 1, positionShare: 0.3 },
  { years: 3, value: 0.93, positionShare: 0.1 },
  { years: 2, value: 1.03, positionShare: 0.55 },
] as const

/** Share of the average that the champion and the last placed receive. */
const FIRST_WEIGHT = 1.6
const LAST_WEIGHT = 0.4
const positionWeight = (index: number, clubs: number) =>
  FIRST_WEIGHT - ((FIRST_WEIGHT - LAST_WEIGHT) * index) / Math.max(1, clubs - 1)

const audienceWeight = (club: Club) => (club.reputation / 100) ** AUDIENCE_WEIGHT

/** What the league pays a club in a year, in euros, by each of the three criteria. */
export function broadcastShares(
  broadcast: LeagueBroadcast,
  league: Competition,
  club: Club,
  leagueClubs: Club[],
): { equal: number; averagePosition: number; audience: number } {
  const total = competitionMoney(league.rules, broadcast.total)
  const parts = broadcast.equal + broadcast.position + broadcast.audience || 1
  const count = Math.max(1, leagueClubs.length)
  const publicOfAll = leagueClubs.reduce((sum, item) => sum + audienceWeight(item), 0) || 1
  return {
    equal: (total * broadcast.equal) / parts / count,
    averagePosition: (total * broadcast.position) / parts / count,
    audience: ((total * broadcast.audience) / parts) * (audienceWeight(club) / publicOfAll),
  }
}

export function isBroadcastDealActive(
  club: Club,
  league: Competition | undefined,
  date: string,
): boolean {
  const deal = club.finances.broadcast
  return (
    !!deal &&
    !!league &&
    deal.leagueId === baseCompetitionId(league.id) &&
    toCareerDateKey(deal.contractUntil) >= toCareerDateKey(date)
  )
}

/** The part of the television money that comes every week, in euros. */
export function weeklyBroadcastIncome(
  club: Club,
  league: Competition | undefined,
  leagueClubs: Club[],
  date: string,
): number {
  const broadcast = league?.rules.broadcast
  if (!league || !broadcast) return 0
  if (broadcast.model === 'individual') {
    const deal = club.finances.broadcast
    if (!deal || !isBroadcastDealActive(club, league, date)) return 0
    return (deal.yearlyValue * (1 - deal.positionShare)) / WEEKS
  }
  const { equal, audience } = broadcastShares(broadcast, league, club, leagueClubs)
  return (equal + audience) / WEEKS
}

/** What an average final position adds in a year, in euros. */
export function averagePositionIncome(
  club: Club,
  league: Competition | undefined,
  leagueClubs: Club[],
  date: string,
): number {
  const broadcast = league?.rules.broadcast
  if (!league || !broadcast) return 0
  if (broadcast.model === 'league') {
    return broadcastShares(broadcast, league, club, leagueClubs).averagePosition
  }
  const deal = club.finances.broadcast
  return deal && isBroadcastDealActive(club, league, date)
    ? deal.yearlyValue * deal.positionShare
    : 0
}

/** The same, for the position that the size of the club promises. */
export function expectedPositionIncome(
  club: Club,
  league: Competition | undefined,
  leagueClubs: Club[],
  date: string,
): number {
  const bigger = leagueClubs.filter((item) => item.reputation > club.reputation).length
  return (
    averagePositionIncome(club, league, leagueClubs, date) *
    positionWeight(bigger, leagueClubs.length)
  )
}

/** Offers of the broadcasters to a club of a league where each one signs its own deal. */
export function generateBroadcastOffers(
  club: Club,
  league: Competition,
  leagueClubs: Club[],
  date: string,
  saveId: string,
): BroadcastDeal[] {
  const { broadcast } = league.rules
  if (broadcast?.model !== 'individual') return []
  const shares = broadcastShares(broadcast, league, club, leagueClubs)
  const market = shares.equal + shares.averagePosition + shares.audience
  // The same offers during the whole year
  const today = toCareerDateKey(date)
  const rng = new SeededRandom(hashSeed(`${saveId}:${club.id}:broadcast:${today.slice(0, 4)}`))
  const { companyNames } = broadcast
  const broadcasters = companyNames?.length ? companyNames : BROADCASTERS
  const first = rng.nextInt(0, broadcasters.length - 1)
  return DEAL_KINDS.map(({ years, value, positionShare }, index) => {
    const variance = 1 + (rng.next() - 0.5) * VALUE_VARIANCE
    return {
      companyName: broadcasters[(first + index) % broadcasters.length]!,
      leagueId: baseCompetitionId(league.id),
      yearlyValue: Math.round((market * value * variance) / 1000) * 1000,
      positionShare,
      contractUntil: addCareerMonths(today, years * 12),
    }
  })
}

export function signBroadcastDeal(club: Club, broadcast: BroadcastDeal): Club {
  return { ...club, finances: { ...club.finances, broadcast } }
}

/** Money of the final table of a league: from the league, or from the deal of each club. */
export function broadcastPrizes(
  league: Competition,
  table: Standing[],
  clubs: Map<string, Club>,
  date: string,
): PrizePayment[] {
  const { broadcast } = league.rules
  if (!broadcast) return []
  const leagueClubs = table.flatMap(({ clubId }) => clubs.get(clubId) ?? [])
  return table.flatMap(({ clubId }, index) => {
    const club = clubs.get(clubId)
    // Only the clubs of the current economy receive the rest of it every week
    if (!club || club.finances.broadcastIncome === undefined) return []
    const average = averagePositionIncome(club, league, leagueClubs, date)
    const amount = Math.round(average * positionWeight(index, table.length))
    if (amount <= 0) return []
    const text = localized('finances.entries.broadcastPosition', {
      cup: league.name,
      position: index + 1,
    })
    return [{ clubId, amount, text, category: 'broadcast' as const }]
  })
}
