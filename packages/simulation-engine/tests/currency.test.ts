import { describe, expect, it } from 'vitest'
import type { Club, Competition } from '@eleven/shared-types'
import {
  FALLBACK_RATES,
  competitionMoney,
  currencyOfCountry,
  negotiationCurrency,
  rateOf,
  withExchangeRate,
} from '../src'
import { leaguePrizes, payPrizes } from '../src/finance/prizes'

const exchange = { ...FALLBACK_RATES, rates: { ...FALLBACK_RATES.rates, BRL: 5, USD: 1.25 } }

describe('currencies', () => {
  it('follow the country, in euros when it is not known', () => {
    expect(['BRA', 'ARG', 'ENG', 'ESP', '', 'XXX'].map(currencyOfCountry)).toEqual([
      'BRL', 'ARS', 'GBP', 'EUR', 'EUR', 'EUR',
    ])
    expect(rateOf('BRL', exchange)).toBe(5)
    expect(rateOf('XXX', exchange)).toBe(1)
  })

  it('are the one of both clubs in a negotiation, or else the euro', () => {
    const club = (countryCode: string) => ({ countryCode })
    expect(negotiationCurrency(club('BRA'), club('BRA'))).toBe('BRL')
    expect(negotiationCurrency(club('BRA'), club('ARG'))).toBe('EUR')
    expect(negotiationCurrency(club('ESP'), club('ITA'))).toBe('EUR')
    expect(negotiationCurrency(club('ECU'), club('USA'))).toBe('USD')
  })

  it('pay the prizes of a competition at the rate of the career', () => {
    const rules = withExchangeRate({ prizes: { champion: 25_000_000 }, currency: 'USD' }, '', exchange)
    expect(rules).toMatchObject({ currency: 'USD', exchangeRate: 1.25 })
    expect(withExchangeRate({}, 'BRA', exchange)).toEqual({ currency: 'BRL', exchangeRate: 5 })

    const league = { id: 'l', name: 'League', rules } as unknown as Competition
    const payments = leaguePrizes(league, [{ clubId: 'a' }, { clubId: 'b' }] as never)
    expect(payments).toMatchObject([{ clubId: 'a', amount: 20_000_000 }])
    const club = { id: 'a', finances: { balance: 1, revenues: [], expenses: [] } } as unknown as Club
    expect(payPrizes([club], payments, '2026-12-01')[0]?.finances.balance).toBe(20_000_001)
    expect(competitionMoney({} as Competition['rules'], 7)).toBe(7)
  })
})
