import type { Club, CompetitionRules, CurrencyCode, ExchangeRates } from '@eleven/shared-types'

/** Every amount kept in a career is in euros; the other currencies are only shown or typed. */
export const BASE_CURRENCY: CurrencyCode = 'EUR'

const EURO_COUNTRIES =
  'AUT BEL BGR BUL HRV CYP EST FIN FRA DEU GER GRC GRE IRL ITA LVA LTU LUX MLT NLD NED PRT POR SVK SVN ESP MCO AND SMR'

/** Codes as databases write them: ISO 3166, or the ones of FIFA where they differ. */
const COUNTRY_CURRENCY: Record<string, CurrencyCode> = {
  ...Object.fromEntries(EURO_COUNTRIES.split(' ').map((country) => [country, 'EUR'])),
  BRA: 'BRL', ARG: 'ARS', URY: 'UYU', URU: 'UYU', PRY: 'PYG', PAR: 'PYG', CHL: 'CLP', CHI: 'CLP',
  COL: 'COP', PER: 'PEN', BOL: 'BOB', ECU: 'USD', VEN: 'USD', MEX: 'MXN', USA: 'USD', CAN: 'CAD',
  ENG: 'GBP', SCO: 'GBP', WAL: 'GBP', NIR: 'GBP', GBR: 'GBP', CHE: 'CHF', SUI: 'CHF', DNK: 'DKK',
  DEN: 'DKK', NOR: 'NOK', SWE: 'SEK', POL: 'PLN', CZE: 'CZK', HUN: 'HUF', ROU: 'RON',
  SRB: 'RSD', TUR: 'TRY', UKR: 'UAH', RUS: 'RUB', ISR: 'ILS', AZE: 'AZN', KAZ: 'KZT',
  SAU: 'SAR', KSA: 'SAR', ARE: 'AED', UAE: 'AED', QAT: 'QAR', EGY: 'EGP', MAR: 'MAD', TUN: 'TND',
  DZA: 'DZD', ALG: 'DZD', ZAF: 'ZAR', RSA: 'ZAR', JPN: 'JPY', KOR: 'KRW', CHN: 'CNY', AUS: 'AUD',
  NZL: 'NZD',
}

/** Units of each currency for one euro in December 2026, for careers created without internet. */
export const FALLBACK_RATES: ExchangeRates = {
  base: BASE_CURRENCY,
  date: '2026-12-27',
  source: 'table',
  rates: {
    EUR: 1, BRL: 6.05, USD: 1.07, GBP: 0.837, ARS: 1744, UYU: 44.3, PYG: 6620, CLP: 1084,
    COP: 3646, PEN: 3.73, BOB: 12.5, MXN: 21.3, CAD: 1.54, CHF: 0.924, DKK: 7.47, NOK: 10.7,
    SEK: 11.2, PLN: 4.43, CZK: 24.5, HUF: 366, RON: 5.35, RSD: 118, TRY: 55.3, UAH: 48,
    RUB: 87.9, ILS: 3.53, AZN: 1.82, KZT: 492, SAR: 4.01, AED: 3.93, QAR: 3.9, EGP: 57.7,
    MAD: 11, TND: 3.34, DZD: 150, ZAR: 19, JPY: 173, KRW: 1430, CNY: 7.15, AUD: 1.64,
    NZD: 1.99,
  },
}

/** Without a known currency, a country does its business in euros. */
export function currencyOfCountry(country: string | undefined): CurrencyCode {
  return COUNTRY_CURRENCY[country ?? ''] ?? BASE_CURRENCY
}

/** Units of the currency for one euro. */
export function rateOf(currency: CurrencyCode, exchange: ExchangeRates = FALLBACK_RATES): number {
  const rate = exchange.rates[currency] ?? FALLBACK_RATES.rates[currency]
  return rate && rate > 0 ? rate : 1
}

export function isKnownCurrency(currency: CurrencyCode): boolean {
  return currency in FALLBACK_RATES.rates
}

export const CURRENCIES = Object.keys(FALLBACK_RATES.rates).sort()

/** Clubs of countries with the same currency negotiate in it, and all the others in euros. */
export function negotiationCurrency(
  one: Pick<Club, 'countryCode'> | null | undefined,
  other: Pick<Club, 'countryCode'> | null | undefined,
): CurrencyCode {
  const currency = currencyOfCountry(one?.countryCode)
  return currency === currencyOfCountry(other?.countryCode) ? currency : BASE_CURRENCY
}

/** The currency of the competition and its rate, which stay the same for the whole career. */
export function withExchangeRate<T extends Pick<CompetitionRules, 'currency' | 'exchangeRate'>>(
  rules: T,
  country: string,
  exchange: ExchangeRates,
): T {
  const currency = rules.currency ?? currencyOfCountry(country)
  return { ...rules, currency, exchangeRate: rateOf(currency, exchange) }
}

/** Money of a competition, kept in its own currency, in euros. */
export function competitionMoney(rules: CompetitionRules, amount = 0): number {
  return amount / (rules.exchangeRate ?? 1)
}
