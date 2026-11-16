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

const ISO3_TO_ISO2: Record<string, string> = {
  BRA: 'br',
  ARG: 'ar',
  ESP: 'es',
  POR: 'pt',
  ENG: 'gb-eng',
  FRA: 'fr',
  GER: 'de',
  DEU: 'de',
  ITA: 'it',
  URU: 'uy',
  COL: 'co',
  PAR: 'py',
  CHI: 'cl',
  USA: 'us',
  MEX: 'mx',
  NED: 'nl',
  BEL: 'be',
  CRO: 'hr',
  SRB: 'rs',
  SEN: 'sn',
  NGA: 'ng',
  EGY: 'eg',
  MAR: 'ma',
  JPN: 'jp',
  KOR: 'kr',
  AUS: 'au',
  ECU: 'ec',
  PER: 'pe',
  VEN: 've',
  BOL: 'bo',
  SCO: 'gb-sct',
  WAL: 'gb-wls',
  NIR: 'gb-nir',
  IRL: 'ie',
  SUI: 'ch',
  SWE: 'se',
  NOR: 'no',
  DEN: 'dk',
  FIN: 'fi',
  POL: 'pl',
  CZE: 'cz',
  AUT: 'at',
  GRE: 'gr',
  TUR: 'tr',
  UKR: 'ua',
  RUS: 'ru',
  RSA: 'za',
  GHA: 'gh',
  CIV: 'ci',
  CMR: 'cm',
  ALG: 'dz',
  TUN: 'tn',
  CAN: 'ca',
  JAM: 'jm',
  CRC: 'cr',
  PAN: 'pa',
  HON: 'hn',
  ZIM: 'zw',
}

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
  const upper = val.toUpperCase()
  if (ISO3_TO_ISO2[upper]) return ISO3_TO_ISO2[upper]
  if (NAME_TO_CODE[val]) return NAME_TO_CODE[val]
  if (val.length === 2) return val.toLowerCase()
  if (val.length === 3) return val.toLowerCase()
  return val.toLowerCase()
})
</script>
