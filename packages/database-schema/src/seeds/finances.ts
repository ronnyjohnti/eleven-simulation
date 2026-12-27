import type { Debt, LeagueBroadcast } from '@eleven/shared-types'

type Broadcast = Omit<LeagueBroadcast, 'total'> & {
  /** Average for each club in a season, in millions of the currency of the country. */
  average: number
}

/**
 * Television money. In Brazil the clubs sell their own matches, elsewhere the league does it.
 * - Série A: between the averages of Libra (R$ 151M) and of the LFU (R$ 130M).
 * - England: about £3bn a season, of which almost two thirds in equal parts.
 * - Spain: €1.432bn shared among the 20 clubs in 2024/25.
 * - The others are estimates: no total by season was found for them.
 */
const BROADCASTS: Record<string, Broadcast> = {
  'br-serie-a': { model: 'individual', average: 138, equal: 40, position: 30, audience: 30 },
  'br-serie-b': { model: 'individual', average: 14, equal: 60, position: 20, audience: 20 },
  'eng-premier-league': { model: 'league', average: 150, equal: 66, position: 17, audience: 17 },
  'esp-la-liga': { model: 'league', average: 71.6, equal: 50, position: 25, audience: 25 },
  'ita-serie-a': { model: 'league', average: 47, equal: 50, position: 28, audience: 22 },
  'ger-bundesliga': { model: 'league', average: 60, equal: 65, position: 25, audience: 10 },
  'fra-ligue-1': { model: 'league', average: 20, equal: 50, position: 28, audience: 22 },
  'arg-primera': { model: 'league', average: 4000, equal: 80, position: 10, audience: 10 },
}

/** The broadcast of a league of the game, for the clubs that it has. */
export function leagueBroadcast(leagueId: string, clubs: number): LeagueBroadcast | undefined {
  const known = BROADCASTS[leagueId]
  if (!known) return undefined
  const { average, ...shares } = known
  return { ...shares, total: Math.round(average * clubs) * 1_000_000 }
}

/** Average ticket in euros, by estimate. */
const TICKET_PRICES: Record<string, number> = {
  ENG: 70, ESP: 50, ITA: 40, GER: 40, FRA: 35, BRA: 11, ARG: 10,
}
export const ticketPrice = (countryCode: string | undefined) => TICKET_PRICES[countryCode ?? '']

interface KnownDebt {
  /** Millions of euros. */
  millions: number
  interestRate: number
  years: number
}
const REAIS = 6.05
const POUNDS = 0.837
const reais = (millions: number): KnownDebt => ({
  millions: millions / REAIS,
  interestRate: 5,
  years: 20,
})
const euros = (millions: number): KnownDebt => ({ millions, interestRate: 3, years: 25 })

/**
 * Long debts of the clubs.
 * - Brazil: total debt in the accounts of 2025, as published by Anresf for the first five; the
 *   others are estimates.
 * - Manchester United: net debt of June 2025. Barcelona and the others of Europe: estimates that
 *   leave the stadium loans of the coming decades out.
 */
const DEBTS: Record<string, KnownDebt> = {
  corinthians: reais(2760),
  'atletico-mineiro': reais(2660),
  'sao-paulo': reais(2450),
  botafogo: reais(2010),
  palmeiras: reais(1580),
  vasco: reais(1000),
  internacional: reais(900),
  fluminense: reais(850),
  cruzeiro: reais(800),
  santos: reais(700),
  gremio: reais(600),
  flamengo: reais(350),
  bahia: reais(300),
  'athletico-paranaense': reais(300),
  'red-bull-bragantino': reais(250),
  coritiba: reais(200),
  vitoria: reais(200),
  'man-utd': euros(831 / POUNDS),
  barcelona: euros(860),
  tottenham: euros(800),
  inter: euros(400),
  juventus: euros(280),
  'atletico-madrid': euros(400),
  roma: euros(400),
}
const OTHER_IDS: Record<string, string> = {
  'atletico-mg': 'atletico-mineiro',
  'athletico-pr': 'athletico-paranaense',
  bragantino: 'red-bull-bragantino',
}

/** Debts that a club has when the career begins, in euros. */
export function startingDebts(clubId: string, startDate: string): Debt[] {
  const debt = DEBTS[OTHER_IDS[clubId] ?? clubId]
  if (!debt) return []
  const year = Number(startDate.slice(0, 4)) + debt.years
  return [
    {
      amount: Math.round(debt.millions * 10) * 100_000,
      interestRate: debt.interestRate,
      dueDate: `${year}-12-31`,
      creditorName: 'Banco Central Esportivo',
    },
  ]
}
