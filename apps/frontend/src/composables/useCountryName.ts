import { useI18n } from 'vue-i18n'
import { countryName } from '@/utils/countries'

/** Names countries in the language of the game. */
export function useCountryName(): (country: string) => string {
  const { t, locale } = useI18n()
  return (country) => countryName(country, locale.value, (nation) => t(`nations.${nation}`))
}
