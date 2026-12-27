import type { ExchangeRates } from '@eleven/shared-types'
import { BASE_CURRENCY, FALLBACK_RATES } from '@eleven/simulation-engine'

/** Free and without a key; its terms ask for the link shown beside the rates. */
const RATES_URL = 'https://open.er-api.com/v6/latest/EUR'
export const RATES_CREDIT_URL = 'https://www.exchangerate-api.com'
const TIMEOUT_MS = 3000

interface RatesResponse {
  result?: string
  base_code?: string
  time_last_update_unix?: number
  rates?: Record<string, number>
}

/** The rates of today, or the ones that come with the game when they cannot be read in time. */
export async function fetchExchangeRates(): Promise<ExchangeRates> {
  try {
    const response = await fetch(RATES_URL, {
      signal: AbortSignal.timeout(TIMEOUT_MS),
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
    })
    const body = (await response.json()) as RatesResponse
    if (!response.ok || body.result !== 'success' || body.base_code !== BASE_CURRENCY) {
      return FALLBACK_RATES
    }
    const rates = Object.fromEntries(
      Object.entries(FALLBACK_RATES.rates).map(([code, fallback]) => {
        const rate = body.rates?.[code]
        return [code, typeof rate === 'number' && rate > 0 ? rate : fallback]
      }),
    )
    const updated = body.time_last_update_unix ?? Date.now() / 1000
    return {
      base: BASE_CURRENCY,
      date: new Date(updated * 1000).toISOString().slice(0, 10),
      source: 'live',
      rates,
    }
  } catch {
    return FALLBACK_RATES
  }
}
