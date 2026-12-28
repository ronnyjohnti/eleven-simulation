import { computed, type ComputedRef } from 'vue'
import { useI18n } from 'vue-i18n'
import { countryName } from '@/utils/countries'

/** Names countries in the language of the game. */
export function useCountryName(): (country: string) => string {
  const { t, locale } = useI18n()
  return (country) => countryName(country, locale.value, (nation) => t(`nations.${nation}`))
}

/** Each country of a list once, by name, to choose one in a filter. */
export function useCountryOptions(
  countries: () => (string | undefined)[],
): ComputedRef<{ value: string; label: string }[]> {
  const nameOf = useCountryName()
  return computed(() =>
    [...new Set(countries().flatMap((country) => country || []))]
      .map((value) => ({ value, label: nameOf(value) }))
      .sort((a, b) => a.label.localeCompare(b.label)),
  )
}
