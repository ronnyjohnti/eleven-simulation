<template>
  <CountryFlag
    v-if="flagCode"
    :country="flagCode"
    :size="size"
    class="inline-flex"
  />
  <span
    v-else
    class="text-[9px] font-data-mono font-bold text-outline px-1 rounded bg-surface-container"
  >
    {{ country || '??' }}
  </span>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import CountryFlag from 'vue-country-flag-next'
import { countryIso2 } from '@/utils/countries'

const props = withDefaults(
  defineProps<{
    country?: string
    size?: 'small' | 'normal' | 'medium' | 'big'
    rounded?: boolean
  }>(),
  {
    size: 'small',
    rounded: false,
  },
)

const NAME_TO_CODE: Record<string, string> = {
  Brasil: 'br',
  Brazil: 'br',
  Argentina: 'ar',
  Espanha: 'es',
  Spain: 'es',
  Portugal: 'pt',
  Inglaterra: 'gb-eng',
  England: 'gb-eng',
  França: 'fr',
  France: 'fr',
  Alemanha: 'de',
  Germany: 'de',
  Itália: 'it',
  Italy: 'it',
  Uruguai: 'uy',
  Uruguay: 'uy',
  Colômbia: 'co',
  Colombia: 'co',
  Paraguai: 'py',
  Paraguay: 'py',
  Chile: 'cl',
  Holanda: 'nl',
  Netherlands: 'nl',
  Bélgica: 'be',
  Belgium: 'be',
}

const flagCode = computed(() => {
  const val = props.country?.trim()
  if (!val) return ''
  const iso2 = countryIso2(val)
  if (iso2) return iso2
  if (NAME_TO_CODE[val]) return NAME_TO_CODE[val]
  return val.toLowerCase()
})
</script>
