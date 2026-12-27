import { computed, shallowRef } from 'vue'
import type { Club, CurrencyCode, ExchangeRates, Save } from '@eleven/shared-types'
import { BASE_CURRENCY, currencyOfCountry, rateOf } from '@eleven/simulation-engine'
import { formatCompactNumber } from './formatters'

const SYMBOLS: Record<CurrencyCode, string> = {
  BRL: 'R$',
  EUR: '€',
  GBP: '£',
  USD: 'US$',
  ARS: 'AR$',
}

const exchange = shallowRef<ExchangeRates>()
const clubCurrency = shallowRef<CurrencyCode>(BASE_CURRENCY)

/** The currency of the country of the managed club, which the screens use. */
export const displayCurrency = computed(() => clubCurrency.value)
export const currentExchange = computed(() => exchange.value)

export function setMoneyContext(
  save: Pick<Save, 'exchange'> | null,
  club: Pick<Club, 'countryCode'> | null,
): void {
  exchange.value = save?.exchange
  clubCurrency.value = save && club ? currencyOfCountry(club.countryCode) : BASE_CURRENCY
}

export const currencySymbol = (currency: CurrencyCode) => SYMBOLS[currency] ?? currency

/** The game keeps every amount in euros. */
export const fromEuros = (euros: number, currency: CurrencyCode) =>
  euros * rateOf(currency, exchange.value)
export const toEuros = (amount: number, currency: CurrencyCode) =>
  amount / rateOf(currency, exchange.value)

/** An amount that already is in the currency, such as the prizes of a competition. */
export function formatAmount(amount: number, currency: CurrencyCode): string {
  const text = formatCompactNumber(amount || 0)
  const symbol = currencySymbol(currency)
  return text.startsWith('-') ? `-${symbol} ${text.slice(1)}` : `${symbol} ${text}`
}

/** An amount of the game, shown in the currency of the managed club or in another one. */
export function formatMoney(euros: number, currency: CurrencyCode = clubCurrency.value): string {
  return formatAmount(fromEuros(euros, currency), currency)
}

/** For movements of money, where the direction matters. */
export function formatSignedMoney(euros: number): string {
  return `${Math.round(euros) > 0 ? '+' : ''}${formatMoney(euros)}`
}
