import { createI18n } from 'vue-i18n'
import { messages, datetimeFormats, DEFAULT_LOCALE, FALLBACK_LOCALE } from '@eleven/localization'
import type { SupportedLocale } from '@eleven/localization'

// Detect browser locale and map to supported locale
function detectLocale(): SupportedLocale {
  const browserLocale = navigator.language
  if (browserLocale.startsWith('pt')) return 'pt-BR'
  if (browserLocale.startsWith('es')) return 'es-ES'
  return DEFAULT_LOCALE
}

export const i18n = createI18n({
  legacy: false,
  locale: detectLocale(),
  fallbackLocale: FALLBACK_LOCALE,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  messages: messages as any,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  datetimeFormats: datetimeFormats as any,
})
