/** Databases name countries by three letters, as in football, and some by the two of ISO 3166. */
const ISO2_BY_FOOTBALL_CODE: Record<string, string> = {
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

/** Code of the flag of a country, or empty when it has none. */
export function countryIso2(country: string | undefined): string {
  const code = country?.trim().toUpperCase() ?? ''
  return ISO2_BY_FOOTBALL_CODE[code] ?? (code.length === 2 ? code.toLowerCase() : '')
}

export const CONTINENTS = [
  'southAmerica',
  'northAmerica',
  'europe',
  'africa',
  'asia',
  'oceania',
] as const
export type Continent = (typeof CONTINENTS)[number]

/** Members of each confederation, which is not always the continent of the map. */
const MEMBERS: Record<Continent, string> = {
  southAmerica: 'ar bo br cl co ec pe py uy ve',
  northAmerica:
    'ag ai aw bb bm bs bz ca cr cu cw dm do gd gt gy hn ht jm kn ky lc ms mx ni pa pr sr sv sx tc tt us vc vg vi',
  europe:
    'ad al am at az ba be bg by ch cy cz de dk ee es fi fo fr gb gb-eng gb-nir gb-sct gb-wls ge gi gr hr hu ie il is it kz li lt lu lv mc md me mk mt nl no pl pt ro rs ru se si sk sm tr ua xk',
  africa:
    'ao bf bi bj bw cd cf cg ci cm cv dj dz eg er et ga gh gm gn gq gw ke km lr ls ly ma mg ml mr mu mw mz na ne ng rw sc sd sl sn so ss st sz td tg tn tz ug za zm zw',
  asia: 'ae af au bd bh bn bt cn gu hk id in iq ir jo jp kg kh kp kr kw la lb lk mm mn mo mv my np om ph pk ps qa sa sg sy th tj tl tm tw uz vn ye',
  oceania: 'as ck fj nc nz pf pg sb to vu ws',
}

const CONTINENT_BY_COUNTRY = new Map(
  CONTINENTS.flatMap((continent) =>
    MEMBERS[continent].split(' ').map((country) => [country, continent] as const),
  ),
)

export const continentOf = (country: string | undefined): Continent | undefined =>
  CONTINENT_BY_COUNTRY.get(countryIso2(country))

/** Code that the databases use for each country: the one of football, when the game knows it. */
export const COUNTRIES: string[] = (() => {
  const codes = new Map<string, string>()
  for (const [code, iso2] of Object.entries(ISO2_BY_FOOTBALL_CODE)) {
    if (!codes.has(iso2)) codes.set(iso2, code)
  }
  for (const iso2 of CONTINENT_BY_COUNTRY.keys()) {
    // Great Britain plays as its four nations
    if (iso2 !== 'gb' && !codes.has(iso2)) codes.set(iso2, iso2.toUpperCase())
  }
  return [...codes.values()]
})()

/** The nations of the United Kingdom have no name in the browser. */
const NATIONS = ['gb-eng', 'gb-sct', 'gb-wls', 'gb-nir'] as const
export type Nation = (typeof NATIONS)[number]

export function countryName(
  country: string,
  locale: string,
  nationName: (nation: Nation) => string,
): string {
  const iso2 = countryIso2(country)
  const nation = NATIONS.find((code) => code === iso2)
  if (nation) return nationName(nation)
  if (!iso2) return country
  return new Intl.DisplayNames(locale, { type: 'region' }).of(iso2.toUpperCase()) ?? country
}
