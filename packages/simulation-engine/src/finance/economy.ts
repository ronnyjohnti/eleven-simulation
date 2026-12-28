import type { Club, Company, Competition, Player } from '@eleven/shared-types'
import { currentSeasonCompetitions } from '../competition/currentSeason'
import { addCareerMonths, hashSeed } from '../transfer/dates'
import {
  expectedPositionIncome,
  generateBroadcastOffers,
  isBroadcastDealActive,
  weeklyBroadcastIncome,
} from './broadcast'
import { calculateWeeklyFinances, homeMatchRevenue, matchdayCosts } from './calculator'
import { LOAN_BANK } from './debts'
import { generateSponsorOffers } from './clubManagement'

/** What the club earns in a normal week, for each unit that it spends. */
const STARTING_MARGIN = 1.03
/** Part of the yearly budget for signings that comes from the income; the rest, from sales. */
const BUDGET_FROM_INCOME = 0.1
const WEEKS = 52

export interface EconomyContext {
  saveId: string
  managedClubId: string
  date: string
  companies?: Company[]
  /** The league where each club plays, with all the clubs of it. */
  leagues: Map<string, { league: Competition; clubs: Club[] }>
}

export function economyContext(
  input: { saveId: string; managedClubId: string; date: string; companies?: Company[] },
  competitions: Competition[],
  clubs: Club[],
): EconomyContext {
  const byId = new Map(clubs.map((club) => [club.id, club]))
  const leagues: EconomyContext['leagues'] = new Map()
  for (const league of currentSeasonCompetitions(competitions)) {
    if (league.type !== 'league') continue
    const leagueClubs = league.clubIds.flatMap((id) => byId.get(id) ?? [])
    for (const { id } of leagueClubs) leagues.set(id, { league, clubs: leagueClubs })
  }
  return { ...input, leagues }
}

/** The clubs of the computer sign their deals as soon as a place is free. */
function withComputerDeals(club: Club, context: EconomyContext): Club {
  const { date, saveId } = context
  const active = club.finances.sponsors.filter(
    (sponsor) => Date.parse(sponsor.contractUntil) >= Date.parse(date),
  )
  const seed = hashSeed(`${saveId}:${club.id}:sponsors:${date.slice(0, 7)}`)
  const offers = generateSponsorOffers(club, date, seed, context.companies).filter(
    ({ type }) => !active.some((sponsor) => sponsor.type === type),
  )
  return offers.length === 0
    ? club
    : { ...club, finances: { ...club.finances, sponsors: [...active, ...offers] } }
}

function withBroadcastDeal(club: Club, context: EconomyContext, first: boolean): Club {
  const { date, saveId, managedClubId } = context
  const place = context.leagues.get(club.id)
  if (!place || isBroadcastDealActive(club, place.league, date)) return club
  const offers = generateBroadcastOffers(club, place.league, place.clubs, date, saveId)
  if (offers.length === 0) return club
  // The manager begins with the shortest one, and later chooses
  const chosen =
    club.id === managedClubId ? 0 : hashSeed(`${saveId}:${club.id}:deal:${date}`) % offers.length
  if (club.id === managedClubId && !first) return club
  return { ...club, finances: { ...club.finances, broadcast: offers[chosen]! } }
}

/** The deals and the television income of the week; careers from before them stay as they were. */
export function withWeeklyDeals(club: Club, context: EconomyContext): Club {
  if (club.finances.broadcastIncome === undefined) return club
  const signed =
    club.id === context.managedClubId ? club : withComputerDeals(club, context)
  return withBroadcastIncome(withBroadcastDeal(signed, context, false), context)
}

/** Deals of the manager's club that end in this week and need a new signature. */
export function endingDeals(
  club: Club,
  currentDate: string,
  nextDate: string,
): ('broadcast' | 'sponsor')[] {
  const ends = (date: string | undefined) =>
    date !== undefined &&
    Date.parse(date) >= Date.parse(currentDate) &&
    Date.parse(date) < Date.parse(nextDate)
  return [
    ...(ends(club.finances.broadcast?.contractUntil) ? (['broadcast'] as const) : []),
    ...(club.finances.sponsors.some((sponsor) => ends(sponsor.contractUntil))
      ? (['sponsor'] as const)
      : []),
  ]
}

function withBroadcastIncome(club: Club, { leagues, date }: EconomyContext): Club {
  const { league, clubs } = leagues.get(club.id) ?? { league: undefined, clubs: [] }
  return {
    ...club,
    finances: {
      ...club.finances,
      broadcastIncome: weeklyBroadcastIncome(club, league, clubs, date),
      broadcastBonus: expectedPositionIncome(club, league, clubs, date) / WEEKS,
    },
  }
}

/**
 * First deals of the club and its other fixed income: members, products and the money of the
 * owner. It is sized once so that any database starts sustainable, and it is negative where the
 * known income is above the costs, which then are of the administration.
 */
export function startEconomy(
  club: Club,
  players: Player[],
  homeMatches: number,
  context: EconomyContext,
): Club {
  if (club.finances.operatingRevenue !== undefined) return club
  const managed = club.id === context.managedClubId
  // The manager signs the sponsors, but the club counts on them
  const sponsored = withComputerDeals(club, context)
  const started = withBroadcastIncome(
    withBroadcastDeal(managed ? club : sponsored, context, true),
    context,
  )
  const position = started.finances.broadcastBonus ?? 0
  const { weeklyRevenue, weeklyExpenses } = calculateWeeklyFinances(
    { ...started, finances: { ...started.finances, sponsors: sponsored.finances.sponsors } },
    players,
    { date: context.date },
  )
  const income =
    weeklyRevenue + position + (homeMatchRevenue(club) - matchdayCosts(club)) * homeMatches
  const signings = (club.finances.transferBudget * BUDGET_FROM_INCOME) / WEEKS
  const operatingRevenue = Math.round(weeklyExpenses * STARTING_MARGIN + signings - income)
  return { ...started, finances: { ...started.finances, operatingRevenue } }
}

/** With less than these weeks of wages, a club of the computer adapts its income to its costs. */
const WEEKS_OF_SAFETY = 12
const RESCUE_INTEREST = 8
const RESCUE_MONTHS = 60

/** At the end of the season, what a club of the computer owes in cash becomes a long debt. */
export function withOwnerSupport(club: Club, date: string): Club {
  const { balance, weeklyWage, debts } = club.finances
  if (club.finances.broadcastIncome === undefined || balance >= weeklyWage * WEEKS_OF_SAFETY) {
    return club
  }
  const adapted = resetEconomy(club)
  if (balance >= 0) return adapted
  const rescue = {
    amount: Math.round(-balance),
    interestRate: RESCUE_INTEREST,
    dueDate: addCareerMonths(date, RESCUE_MONTHS),
    creditorName: LOAN_BANK,
  }
  return {
    ...adapted,
    finances: { ...adapted.finances, balance: 0, debts: [...debts, rescue] },
  }
}

/**
 * Who changes of division has another size of income. The owners of the clubs of the computer
 * adapt it to the squad; the manager has to do it alone.
 */
export function resetEconomy(club: Club): Club {
  if (club.finances.broadcastIncome === undefined) return club
  const finances = { ...club.finances }
  delete finances.operatingRevenue
  return { ...club, finances }
}

export const leagueOfClub = (club: Club, competitions: Competition[]) =>
  currentSeasonCompetitions(competitions).find(
    (item) => item.type === 'league' && item.clubIds.includes(club.id),
  )

