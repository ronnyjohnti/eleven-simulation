import { afterEach, describe, expect, it } from 'vitest'
import { FALLBACK_RATES } from '@eleven/simulation-engine'
import {
  currencyOfClub,
  currencyOfDeal,
  displayCurrency,
  formatAmount,
  formatMoney,
  formatOriginalMoney,
  formatSignedMoney,
  setClubCurrencies,
  setMoneyContext,
  toEuros,
} from './money'
import { settleRounding } from './paymentRounding'

const exchange = { ...FALLBACK_RATES, rates: { EUR: 1, BRL: 6, ARS: 1500 } }

afterEach(() => setMoneyContext(null, null))

describe('money on the screens', () => {
  it('is in the currency of the country of the club, at the rate of the career', () => {
    expect(formatMoney(2_000_000)).toBe('€ 2.0M')
    setMoneyContext({ exchange }, { countryCode: 'BRA' })
    expect(displayCurrency.value).toBe('BRL')
    expect(formatMoney(2_000_000)).toBe('R$ 12.0M')
    expect(formatMoney(-250_000)).toBe('-R$ 1.5M')
    expect(formatMoney(-0.02)).toBe('R$ 0')
    expect(formatSignedMoney(1000)).toBe('+R$ 6k')
    expect(formatMoney(2_000_000, 'EUR')).toBe('€ 2.0M')
    setMoneyContext({ exchange }, { countryCode: 'ARG' })
    expect(formatMoney(2_000_000)).toBe('AR$ 3.0B')
  })

  it('shows what was agreed in another currency in it, with the conversion', () => {
    setMoneyContext({ exchange }, { countryCode: 'BRA' })
    setClubCurrencies([
      { id: 'own', countryCode: 'BRA' },
      { id: 'rival', countryCode: 'BRA' },
      { id: 'abroad', countryCode: 'ESP' },
    ])
    expect(formatOriginalMoney(1_500_000, 'EUR')).toBe('€ 1.5M (R$ 9.0M)')
    expect(formatOriginalMoney(1_500_000, 'BRL')).toBe('R$ 9.0M')
    expect(formatOriginalMoney(1000, currencyOfClub('abroad'), '/mês')).toBe('€ 1k/mês (R$ 6k)')
    expect(currencyOfDeal('own', 'rival')).toBe('BRL')
    expect(currencyOfDeal('own', 'abroad')).toBe('EUR')
    // A free agent has no club to negotiate with
    expect(currencyOfDeal('own', '')).toBe('BRL')
  })

  it('keeps an amount that already is in its currency', () => {
    setMoneyContext({ exchange }, { countryCode: 'BRA' })
    expect(formatAmount(25_000_000, 'USD')).toBe('US$ 25.0M')
    expect(formatAmount(900, 'CLP')).toBe('CLP 900')
  })

  it('gives the cents of the exchange to the last payment, and nothing more', () => {
    setMoneyContext({ exchange }, { countryCode: 'BRA' })
    const total = Math.round(toEuros(1_000_000, 'BRL'))
    const third = (id: string) => ({
      id,
      amount: Math.round(toEuros(1_000_000 / 3, 'BRL')),
      dueDate: '2026-01-01',
    })
    const schedule = settleRounding([third('a'), third('b'), third('c')], total)
    expect(schedule.reduce((sum, { amount }) => sum + amount, 0)).toBe(total)
    expect(settleRounding([third('a')], total)).toEqual([third('a')])
  })
})
