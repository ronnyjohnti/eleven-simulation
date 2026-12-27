/**
 * @eleven/localization
 *
 * Internationalization strings for eleven-simulation.
 * Used by Vue I18n in the frontend.
 *
 * Rule: NO hardcoded strings in Vue components.
 * All text must use t('key') from these translations.
 */

import ptBR from './pt-BR'
import enUS from './en-US'
import esES from './es-ES'

export { ptBR, enUS, esES }

export const SUPPORTED_LOCALES = ['pt-BR', 'en-US', 'es-ES'] as const
export type SupportedLocale = (typeof SUPPORTED_LOCALES)[number]

export const DEFAULT_LOCALE: SupportedLocale = 'pt-BR'
export const FALLBACK_LOCALE: SupportedLocale = 'en-US'

export const messages = {
  'pt-BR': ptBR,
  'en-US': enUS,
  'es-ES': esES,
}

// Career dates are stored in UTC: reading them locally could show the previous day
export const datetimeFormats = {
  'pt-BR': {
    short: {
      timeZone: 'UTC' as const,
      year: 'numeric' as const,
      month: 'short' as const,
      day: 'numeric' as const,
    },
    long: {
      timeZone: 'UTC' as const,
      year: 'numeric' as const,
      month: 'long' as const,
      day: 'numeric' as const,
      weekday: 'long' as const,
    },
  },
  'en-US': {
    short: {
      timeZone: 'UTC' as const,
      year: 'numeric' as const,
      month: 'short' as const,
      day: 'numeric' as const,
    },
    long: {
      timeZone: 'UTC' as const,
      year: 'numeric' as const,
      month: 'long' as const,
      day: 'numeric' as const,
      weekday: 'long' as const,
    },
  },
  'es-ES': {
    short: {
      timeZone: 'UTC' as const,
      year: 'numeric' as const,
      month: 'short' as const,
      day: 'numeric' as const,
    },
    long: {
      timeZone: 'UTC' as const,
      year: 'numeric' as const,
      month: 'long' as const,
      day: 'numeric' as const,
      weekday: 'long' as const,
    },
  },
} as const
