import { afterEach, describe, expect, it, vi } from 'vitest'
import { FALLBACK_RATES } from '@eleven/simulation-engine'
import { fetchExchangeRates } from './exchange-rates'

const answer = (body: object, ok = true) =>
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok, json: async () => body }))

afterEach(() => vi.unstubAllGlobals())

describe('exchange rates of a new career', () => {
  it('are the ones of the day, with the table of the game for what is missing', async () => {
    answer({
      result: 'success',
      base_code: 'EUR',
      time_last_update_unix: Date.UTC(2027, 0, 2) / 1000,
      rates: { EUR: 1, BRL: 7.5, USD: 0, XYZ: 3 },
    })
    const exchange = await fetchExchangeRates()
    expect(exchange).toMatchObject({ source: 'live', date: '2027-01-02', rates: { BRL: 7.5 } })
    expect(exchange.rates['USD']).toBe(FALLBACK_RATES.rates['USD'])
    expect(exchange.rates).not.toHaveProperty('XYZ')
  })

  it('come from the table of the game without internet or with a wrong answer', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')))
    expect(await fetchExchangeRates()).toBe(FALLBACK_RATES)
    answer({ result: 'error' })
    expect(await fetchExchangeRates()).toBe(FALLBACK_RATES)
    answer({ result: 'success', base_code: 'USD', rates: {} })
    expect(await fetchExchangeRates()).toBe(FALLBACK_RATES)
  })
})
