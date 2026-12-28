import type { Club, Competition, FinanceCategory, LocalizedText, Match, Standing } from '@eleven/shared-types'
import { MAX_FINANCE_ENTRIES_HISTORY } from '../constants'
import { competitionMoney } from './currency'
import { localized } from '../utils/localized'

export interface PrizePayment {
  clubId: string
  amount: number
  text: LocalizedText
  category?: FinanceCategory
}

/** What each club earns for playing a phase and for its results in it, in euros. */
export function phasePrizes(
  cup: Competition,
  round: number,
  matches: Match[],
  text: LocalizedText,
): PrizePayment[] {
  const phase = cup.rules.cupPhases?.[round - 1]
  if (!phase) return []
  const amounts = new Map<string, number>()
  const add = (clubId: string, amount = 0) =>
    amounts.set(clubId, (amounts.get(clubId) ?? 0) + amount)

  const played = matches.filter((match) => match.round === round && match.result)
  for (const id of new Set(played.flatMap((m) => [m.homeClubId, m.awayClubId]))) {
    add(id, phase.prize)
  }
  for (const { homeClubId, awayClubId, result } of played) {
    const balance = result!.homeGoals - result!.awayGoals
    if (balance === 0) {
      add(homeClubId, phase.drawPrize)
      add(awayClubId, phase.drawPrize)
    } else {
      add(balance > 0 ? homeClubId : awayClubId, phase.winPrize)
    }
  }
  return [...amounts].flatMap(([clubId, amount]) =>
    amount > 0 ? [{ clubId, amount: competitionMoney(cup.rules, amount), text }] : [],
  )
}

/** Sponsors and television of a competition, in equal parts for the clubs that played it. */
export function dealPayments({ name, rules, clubIds }: Competition): PrizePayment[] {
  const pay = (
    deals: { value: number }[],
    category: FinanceCategory,
    key: string,
  ): PrizePayment[] => {
    const total = deals.reduce((sum, { value }) => sum + value, 0)
    if (total <= 0) return []
    const amount = Math.round(competitionMoney(rules, total) / clubIds.length)
    const text = localized(`finances.entries.${key}`, { cup: name })
    return clubIds.map((clubId) => ({ clubId, amount, text, category }))
  }
  const deals = rules.deals ?? []
  return [
    ...pay(deals.filter(({ role }) => role !== 'tv'), 'sponsorship', 'competitionSponsors'),
    ...pay(deals.filter(({ role }) => role === 'tv'), 'broadcast', 'competitionTv'),
  ]
}

/** Prizes of a finished league, from its final table. */
export function leaguePrizes(league: Competition, table: Standing[]): PrizePayment[] {
  const { champion = 0, runnerUp = 0, participation = 0 } = league.rules.prizes ?? {}
  const text = (key: string) => localized(`finances.entries.${key}`, { cup: league.name })
  const payments = [
    { clubId: table[0]?.clubId, amount: champion, text: text('championPrize') },
    { clubId: table[1]?.clubId, amount: runnerUp, text: text('runnerUpPrize') },
    ...table.map(({ clubId }) => ({ clubId, amount: participation, text: text('entryPrize') })),
  ]
  return payments.flatMap(({ clubId, ...payment }) =>
    clubId && payment.amount > 0
      ? [{ clubId, ...payment, amount: competitionMoney(league.rules, payment.amount) }]
      : [],
  )
}

/** Clubs that receive prizes, with the money in their books. */
export function payPrizes(clubs: Club[], payments: PrizePayment[], date: string): Club[] {
  const byClub = new Map<string, PrizePayment[]>()
  for (const payment of payments) {
    byClub.set(payment.clubId, [...(byClub.get(payment.clubId) ?? []), payment])
  }
  return clubs.flatMap((club) => {
    const own = byClub.get(club.id)
    if (!own) return []
    const entries = own.map(({ amount, text, category = 'prize' }) => ({
      amount,
      category,
      text,
      date,
    }))
    return [
      {
        ...club,
        finances: {
          ...club.finances,
          balance: club.finances.balance + own.reduce((sum, { amount }) => sum + amount, 0),
          revenues: [...club.finances.revenues, ...entries].slice(-MAX_FINANCE_ENTRIES_HISTORY),
        },
      },
    ]
  })
}
