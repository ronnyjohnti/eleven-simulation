/**
 * Builds the real world patch from the data that fetch.py downloads.
 * Usage, from apps/frontend: node scripts/real-world-patch/run.mjs <data dir> <output.elevenpatch>
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import JSZip from 'jszip'
import type { Player, PlayerAttributes, PositionCode } from '@eleven/shared-types'
import { importPayloadSchema } from '../../../../packages/database-schema/src/zod-schemas'
import { getRealTransferBudget } from '../../../../packages/database-schema/src/seeds/transfer-budgets'
import { calculateAbility } from '../../../../packages/simulation-engine/src/match/strength'
import { rollPotential } from '../../../../packages/simulation-engine/src/training/potential'
import { hashSeed } from '../../../../packages/simulation-engine/src/transfer/dates'
import { fairWeeklyWage } from '../../../../packages/simulation-engine/src/transfer/wages'
import { withMarketValue } from '../../../../packages/simulation-engine/src/transfer/valuation'
import { SeededRandom } from '../../../../packages/simulation-engine/src/utils/rng'
import { COPA_DO_BRASIL, withClubState } from '../../../../packages/database-schema/src/seeds/brazil-cup-clubs'
import { leagueBroadcast, startingDebts, ticketPrice } from '../../../../packages/database-schema/src/seeds/finances'
import { LEAGUE_SEASONS } from '../../../../packages/database-schema/src/seeds/seasons'
import { LEAGUES, SERIE_B } from './clubs'
import { CONTINENTAL_CUPS, TM_GUESTS, WIKI_GUESTS } from './continental'
import faces from './faces.json'
import reputations from './reputations.json'
import { withHabits } from './habits'
import { withVenuesAndCompanies } from './venues'

const START = '2026-01-04T00:00:00.000Z'
const SEASON = '2025'

type Row = Record<string, string>

function parseCsv(text: string): Row[] {
  const rows: string[][] = [[]]
  let cell = ''
  let quoted = false
  for (let i = 0; i < text.length; i++) {
    const c = text[i]!
    if (quoted) {
      if (c !== '"') cell += c
      else if (text[i + 1] === '"') cell += text[i++]
      else quoted = false
    } else if (c === '"') quoted = true
    else if (c === ',' || c === '\n') {
      rows.at(-1)!.push(cell.replace(/\r$/, ''))
      cell = ''
      if (c === '\n') rows.push([])
    } else cell += c
  }
  const [head, ...body] = rows
  return body
    .filter((r) => r.length === head!.length)
    .map((r) => Object.fromEntries(head!.map((key, i) => [key, r[i]!])))
}

// ISO3 codes that the game's flags know; ISO2 for every other country.
const COUNTRIES: Record<string, string> = Object.fromEntries(
  `Brazil=BR,BRA=BR,Argentina=ARG,England=ENG,Germany=GER,Spain=ESP,Italy=ITA,France=FRA,Portugal=POR,
Uruguay=URU,Colombia=COL,Paraguay=PAR,Chile=CHI,United States=USA,Mexico=MEX,Netherlands=NED,Belgium=BEL,
Croatia=CRO,Serbia=SRB,Senegal=SEN,Nigeria=NGA,Egypt=EGY,Morocco=MAR,Japan=JPN,Korea South=KOR,
Australia=AUS,Ecuador=ECU,Peru=PER,Venezuela=VEN,Bolivia=BOL,Scotland=SCO,Wales=WAL,Northern Ireland=NIR,
Ireland=IRL,Switzerland=SUI,Sweden=SWE,Norway=NOR,Denmark=DEN,Finland=FIN,Poland=POL,Czech Republic=CZE,
Austria=AUT,Greece=GRE,Türkiye=TUR,Ukraine=UKR,Russia=RUS,South Africa=RSA,Ghana=GHA,Cote d'Ivoire=CIV,
Cameroon=CMR,Algeria=ALG,Tunisia=TUN,Canada=CAN,Jamaica=JAM,Panama=PAN,Honduras=HON,Zimbabwe=ZIM,
Bosnia-Herzegovina=BA,Slovenia=SI,Armenia=AM,Hungary=HU,Slovakia=SK,DR Congo=CD,Albania=AL,Kosovo=XK,
New Zealand=NZ,Burkina Faso=BF,Estonia=EE,Equatorial Guinea=GQ,Romania=RO,North Macedonia=MK,Guadeloupe=GP,
Georgia=GE,Suriname=SR,Philippines=PH,Syria=SY,Angola=AO,Togo=TG,Dominican Republic=DO,Bulgaria=BG,
Montenegro=ME,Mozambique=MZ,Cape Verde=CV,Indonesia=ID,Guinea=GN,Guinea-Bissau=GW,GNB=GW,Cyprus=CY,Iceland=IS,
Bangladesh=BD,Curacao=CW,Luxembourg=LU,Mali=ML,Israel=IL,The Gambia=GM,Haiti=HT,Central African Republic=CF,
Libya=LY,Malaysia=MY,Zambia=ZM,Andorra=AD,Latvia=LV,Iraq=IQ,Niger=NE,Benin=BJ,Comoros=KM,Malta=MT,
Puerto Rico=PR,Uzbekistan=UZ,Lithuania=LT,Jordan=JO,Mauritania=MR,Moldova=MD,Trinidad and Tobago=TT,
Kenya=KE,Lebanon=LB,Cuba=CU,Gabon=GA,Costa Rica=CR,Iran=IR,Liberia=LR,AZE=AZ,BIH=BA,BLR=BY,CPV=CV,CYP=CY,DOM=DO,
GUA=GT,HAI=HT,HUN=HU,KAZ=KZ,LAT=LV,LBN=LB,LIT=LT,MNE=ME,MOZ=MZ,PLE=PS,ROU=RO,SYR=SY,ARM=AM,BUL=BG,Burundi=BI,CHL=CL,CHN=CN,Congo=CG,FIJ=FJ,GUI=GN,ISR=IL,JOR=JO,KOS=XK,Madagascar=MG,
Martinique=MQ,MDA=MD,MLI=ML,NGR=NG,NZL=NZ,Saudi Arabia=SA,Sierra Leone=SL,SOM=SO,SVK=SK,SVN=SI,Uganda=UG,Guatemala=GT,El Salvador=SV,Nicaragua=NI,Tanzania=TZ,Rwanda=RW,Ethiopia=ET,Sudan=SD,Botswana=BW,Namibia=NA,Malawi=MW,Eswatini=SZ,Lesotho=LS,Chad=TD,Vietnam=VN,Thailand=TH,Qatar=QA,Kuwait=KW,United Arab Emirates=AE,UAE=AE,Yemen=YE,Oman=OM,Bahrain=BH,Tajikistan=TJ,Kyrgyzstan=KG,Turkmenistan=TM,India=IN,Belarus=BY,Belize=BZ,Guyana=GY,Aruba=AW,Bermuda=BM,Barbados=BB,Grenada=GD,St. Kitts & Nevis=KN,Saint Kitts and Nevis=KN,Antigua and Barbuda=AG,Saint Lucia=LC,Chinese Taipei=TW,Hong Kong=HK,Singapore=SG,Afghanistan=AF,Congo DR=CD,Palestine=PS,SER=SRB,SLO=SI,DRC=CD,UGA=UG,BFA=BF,CGO=CG,TAN=TZ`
    .split(',')
    .map((pair) => pair.trim().split('=')),
)
const KNOWN_CODES = new Set(Object.values(COUNTRIES))

function countryCode(name: string): string {
  const key = name.replace(',', '').trim()
  const code = COUNTRIES[key] ?? (KNOWN_CODES.has(key) ? key : undefined)
  if (!code) throw new Error(`Unknown country: ${name}`)
  return code
}

type Shape = Omit<PlayerAttributes, 'reflexes'>
const shape = (
  finishing: number, passing: number, defending: number,
  speed: number, physical: number, technique: number,
): Shape => ({ finishing, passing, defending, speed, physical, technique })

/** Points above or below the player's level that are typical of each position. */
const SHAPES: Record<PositionCode, Shape> = {
  GK: shape(-50, -12, -45, -22, 0, -20),
  CB: shape(-32, -8, 6, -6, 8, -10),
  LB: shape(-20, 0, 2, 7, -1, 0),
  RB: shape(-20, 0, 2, 7, -1, 0),
  LWB: shape(-15, 1, -1, 8, -1, 2),
  RWB: shape(-15, 1, -1, 8, -1, 2),
  CDM: shape(-20, 3, 4, -3, 5, 0),
  CM: shape(-9, 6, -5, -1, 0, 5),
  LM: shape(-4, 3, -14, 7, -3, 6),
  RM: shape(-4, 3, -14, 7, -3, 6),
  CAM: shape(-1, 6, -26, 1, -7, 9),
  LW: shape(0, -1, -32, 9, -6, 7),
  RW: shape(0, -1, -32, 9, -6, 7),
  CF: shape(3, 0, -34, 2, 0, 5),
  ST: shape(6, -9, -38, 2, 4, -1),
}
const ALSO_PLAYS: Partial<Record<PositionCode, [PositionCode, number][]>> = {
  LB: [['LWB', 85]], RB: [['RWB', 85]], CDM: [['CM', 80]], CM: [['CDM', 75], ['CAM', 70]],
  CAM: [['CM', 75]], LM: [['LW', 85]], RM: [['RW', 85]], LW: [['LM', 80], ['RW', 75]],
  RW: [['RM', 80], ['LW', 75]], CF: [['ST', 90], ['CAM', 75]], ST: [['CF', 85]],
}
const POSITIONS: Record<string, PositionCode> = {
  Goalkeeper: 'GK', 'Centre-Back': 'CB', 'Left-Back': 'LB', 'Right-Back': 'RB',
  'Defensive Midfield': 'CDM', 'Central Midfield': 'CM', 'Attacking Midfield': 'CAM',
  'Left Midfield': 'LM', 'Right Midfield': 'RM', 'Left Winger': 'LW', 'Right Winger': 'RW',
  'Second Striker': 'CF', 'Centre-Forward': 'ST',
}
/** Wikipedia only tells the sector; the squad is filled in this order. */
const BY_SECTOR: Record<string, PositionCode[]> = {
  GK: ['GK'],
  DF: ['CB', 'RB', 'CB', 'LB'],
  MF: ['CDM', 'CM', 'CAM', 'CM'],
  FW: ['ST', 'RW', 'LW', 'ST'],
}

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))

/** The market discounts age, so the same price means a better player when he is older. */
const ageDiscount = (age: number, keeper: boolean) =>
  clamp(1 - (age - (keeper ? 31 : 28)) * 0.12, 0.15, 1)

/** Level today from the real market value in euros, which for the young also pays for the future. */
function abilityFromValue(euros: number, age: number, position: PositionCode): number {
  const keeper = position === 'GK'
  const prime = (euros * (keeper ? 1.7 : 1)) / ageDiscount(age, keeper)
  const future = Math.max(0, (keeper ? 25 : 23) - age) * 1.3
  const level = 58 + 11 * Math.log10(prime / 1e6) - future
  // Whoever is in a professional squad is near the level the game expects at his age, at least.
  const floor = 44 + clamp(age - 16, 0, 6)
  return Math.min(90, level < floor ? floor - (floor - level) * 0.25 : level)
}

interface Source {
  id: string
  name: string
  clubId: string
  position: PositionCode
  country: string
  birthDate?: string | undefined
  age: number
  foot: string
  height: number
  contract: string
  euros: number
  shirtNumber?: number | undefined
}

const ageAt = (birth: string) =>
  Math.floor((Date.parse(START) - Date.parse(birth)) / (365.2425 * 86_400_000))

function shortName(name: string): string {
  if (name.length <= 14) return name
  const words = name.split(' ')
  const suffix = /^(Junior|Júnior|Jr\.?|Filho|Neto)$/i.test(words.at(-1)!)
  const from = Math.max(1, words.length - (suffix ? 2 : 1))
  const particle = /^(de|da|do|dos|van|von|der|den|di|del|la|le|el|al|ter|ten|mac)$/i
  let start = from
  while (start > 1 && particle.test(words[start - 1]!)) start--
  return words.slice(start).join(' ')
}

function createPlayer(source: Source, countryCode: string | undefined): Player {
  const { position, age } = source
  const rng = new SeededRandom(hashSeed(`real:${source.id}`))
  const noise = (size: number) => (rng.next() + rng.next() - 1) * size
  const target = abilityFromValue(source.euros, age, position) + noise(1.5)
  const offsets = { ...SHAPES[position] }
  for (const key of Object.keys(offsets) as (keyof Shape)[]) offsets[key] += noise(6)
  offsets.speed -= Math.max(0, age - 30) * 1.2
  if (source.height) offsets.physical += clamp((source.height - 181) * 0.35, -5, 5)

  const attributesAt = (level: number): PlayerAttributes => ({
    ...(Object.fromEntries(
      Object.entries(offsets).map(([key, offset]) => [key, clamp(Math.round(level + offset), 12, 97)]),
    ) as unknown as Shape),
    reflexes: position === 'GK' ? clamp(Math.round(level + 2), 12, 97) : 20,
  })
  const player: Player = {
    id: source.id,
    name: source.name,
    displayName: shortName(source.name),
    ...(source.birthDate ? { birthDate: source.birthDate } : {}),
    age,
    gender: 'male',
    nationality: source.country,
    dominantFoot: source.foot === 'left' || source.foot === 'both' ? source.foot : 'right',
    positions: [
      { code: position, familiarity: 100 },
      ...(ALSO_PLAYS[position] ?? []).map(([code, familiarity]) => ({ code, familiarity })),
    ],
    ...(source.shirtNumber ? { shirtNumber: source.shirtNumber } : {}),
    attributes: attributesAt(target),
    hidden: {
      consistency: Math.round(clamp(58 + (age - 24) * 1.2 + noise(25), 30, 95)),
      bigGamePerformance: Math.round(clamp(60 + noise(35), 25, 95)),
      potential: 0,
      individualPotential: true,
    },
    morale: 80,
    fitness: 95,
    contractUntil: source.contract,
    salary: 0,
    value: 0,
    clubId: source.clubId,
    history: [],
  }
  let level = target
  for (let i = 0; i < 6; i++) {
    level += target - calculateAbility(player)
    player.attributes = attributesAt(level)
  }
  // What the market pays today is a floor for who is still growing.
  const promised = age < 24 ? abilityFromValue(source.euros, 24, position) + (24 - age) * 0.6 : 0
  player.hidden.potential = Math.round(clamp(Math.max(rollPotential(player), promised), 0, 97))
  const valued = withMarketValue(player)
  return { ...valued, salary: fairWeeklyWage(valued, countryCode) }
}

/** Prices stop being updated when a player leaves the leagues of the data, so old ones fade. */
function currentPrice(p: Row | undefined): number {
  const price = Number(p?.['market_value_in_eur']) || 0
  const yearsOld = Math.max(0, Number(SEASON) - Number(p?.['last_season'] ?? SEASON))
  return yearsOld === 0 ? price : Math.min(1_200_000, price * 0.6 ** yearsOld)
}

const median = (values: number[]) => [...values].sort((a, b) => a - b)[values.length >> 1] ?? 0

export async function build(dataDir: string, output: string) {
  const csv = (name: string) =>
    parseCsv(gunzipSync(readFileSync(`${dataDir}/${name}.csv.gz`)).toString('utf8'))
  const tmPlayers = csv('players')
  const tmClubs = new Map(csv('clubs').map((club) => [club['club_id']!, club]))
  const tmById = new Map(tmPlayers.map((p) => [p['player_id']!, p]))
  type Wiki = {
    stadiums: Record<string, [string, number]>
    squads: Record<string, { sec: string; no?: string; nat: string; pos: string; name: string; link: string | null }[]>
    q: Record<string, string | null>
    ent: Record<string, { dob: string[]; tm: string[] }>
  }
  const readWiki = (name: string) =>
    JSON.parse(readFileSync(`${dataDir}/${name}.json`, 'utf8')) as Wiki
  const wiki = readWiki('serieb')
  const files = ['guests', 'guests2', 'guests3'].map(readWiki)
  const guestWiki = {
    stadiums: Object.assign({}, ...files.map(({ stadiums }) => stadiums)) as Wiki['stadiums'],
    squads: Object.assign({}, ...files.map(({ squads }) => squads)) as Wiki['squads'],
    q: Object.assign({}, ...files.map(({ q }) => q)) as Wiki['q'],
    ent: Object.assign({}, ...files.map(({ ent }) => ent)) as Wiki['ent'],
  }
  const sources = new Map<string, Source>()
  /** Players without a Transfermarkt number, by their item in Wikidata, for fetch_faces.py. */
  const wikidata: Record<string, string> = {}
  const report = { estimatedAge: 0, estimatedValue: 0, moved: [] as string[] }

  const contractOf = (raw: string, id: string) =>
    raw && raw.slice(0, 10) >= '2026-06-01'
      ? `${raw.slice(0, 10)}T00:00:00Z`
      : `${2026 + (hashSeed(`contract:${id}`) % 3)}-12-31T00:00:00Z`
  const fromTm = (p: Row, clubId: string, euros: number, country = p['country_of_citizenship']!): Source => ({
    id: `tm_${p['player_id']}`,
    name: p['name']!.trim(),
    clubId,
    position: POSITIONS[p['sub_position']!] ?? 'CM',
    country: countryCode(country),
    birthDate: p['date_of_birth']!.slice(0, 10),
    age: clamp(ageAt(p['date_of_birth']!.slice(0, 10)), 15, 45),
    foot: p['foot']!,
    height: Number(p['height_in_cm']) || 0,
    contract: contractOf(p['contract_expiration_date']!, p['player_id']!),
    euros,
  })

  for (const { clubs } of [...LEAGUES, ...Object.values(TM_GUESTS).map((clubs) => ({ clubs }))]) {
    for (const [tm, clubId] of clubs) {
      const squad = tmPlayers.filter(
        (p) => p['current_club_id'] === String(tm) && p['last_season'] === SEASON,
      )
      // Who has no price yet is worth less than nearly everyone in the squad.
      const prices = squad.map((p) => Number(p['market_value_in_eur'])).filter(Boolean).sort((a, b) => a - b)
      const low = Math.max(50_000, (prices[Math.floor(prices.length * 0.12)] ?? 100_000) * 0.6)
      for (const p of squad) {
        const price = Number(p['market_value_in_eur'])
        if (!price) report.estimatedValue++
        sources.set(p['player_id']!, fromTm(p, clubId, price || low))
      }
    }
  }

  /** `millions` is the rough price of the whole squad, for the clubs with few known prices. */
  const addWikiSquad = (wiki: ReturnType<typeof readWiki>, page: string, clubId: string, millions?: number) => {
    const seen = new Set<string>()
    const counters: Record<string, number> = {}
    const others = millions ? /loan|^in$|^out$|retired|reserve|youth/i : /loan/i
    const listed = wiki.squads[page]!.filter((p) => !others.test(p.sec))
    if (listed.length < 18) throw new Error(`Only ${listed.length} players of ${page}`)
    const squad = listed.map((p) => {
      const entity = p.link ? wiki.ent[wiki.q[p.link] ?? ''] : undefined
      return { ...p, entity, tm: entity?.tm.map((id) => tmById.get(id)).find(Boolean) }
    })
    const typical = millions
      ? (millions * 1e6) / squad.length / 0.7
      : median(squad.map((p) => currentPrice(p.tm)).filter(Boolean)) || 250_000
    for (const p of squad) {
      const key = p.tm?.['player_id'] ?? `${p.name}|${p.pos}`
      if (seen.has(key)) continue
      seen.add(key)
      const shirtNumber = Number(p.no) || undefined
      const young = /youth/i.test(p.sec)
      const price = currentPrice(p.tm)
      const euros = price || typical * (young ? 0.3 : 0.7)
      if (!price) report.estimatedValue++
      if (p.tm) {
        const previous = sources.get(key)
        if (previous) report.moved.push(`${p.name}: ${previous.clubId} > ${clubId}`)
        sources.set(key, { ...fromTm(p.tm, clubId, euros, p.nat), name: p.name, shirtNumber })
        continue
      }
      const sector = p.pos.toUpperCase()
      const options = BY_SECTOR[sector]
      if (!options) throw new Error(`Unknown sector ${p.pos} of ${p.name}`)
      const count = (counters[sector] = (counters[sector] ?? -1) + 1)
      const id = `wp_${clubId}_${hashSeed(key).toString(36)}`
      const item = p.link ? wiki.q[p.link] : undefined
      if (item) wikidata[id] = item
      const birth = p.entity?.dob.find((d) => /^\d{4}-\d\d-\d\d$/.test(d))?.replace(/-00/g, '-01')
      if (!birth) report.estimatedAge++
      const guess = young ? 17 + (hashSeed(id) % 4) : 21 + (hashSeed(id) % 9)
      const position = options[count % options.length]!
      sources.set(id, {
        id, name: p.name, clubId, position, country: countryCode(p.nat), birthDate: birth,
        age: birth ? clamp(ageAt(birth), 15, 45) : guess,
        foot: /^L/.test(position) ? 'left' : 'right', height: 0,
        contract: contractOf('', id), euros, shirtNumber,
      })
    }
  }
  for (const [page, clubId] of SERIE_B) addWikiSquad(wiki, page, clubId)
  for (const rows of Object.values(WIKI_GUESTS)) {
    for (const [page, clubId, , , , , millions] of rows) addWikiSquad(guestWiki, page, clubId, millions)
  }

  writeFileSync(`${dataDir}/wikidata.json`, JSON.stringify(wikidata))

  // Two players of a club never share a number.
  const numbers = new Set<string>()
  for (const source of sources.values()) {
    const key = `${source.clubId}:${source.shirtNumber}`
    if (source.shirtNumber && numbers.has(key)) source.shirtNumber = undefined
    numbers.add(key)
  }

  const eurosByClub = new Map<string, number>()
  for (const s of sources.values()) eurosByClub.set(s.clubId, (eurosByClub.get(s.clubId) ?? 0) + s.euros)
  const countryOfClub = new Map<string, string>([
    ...LEAGUES.flatMap(({ clubs, country }) => clubs.map(([, id]) => [id, country] as [string, string])),
    ...SERIE_B.map(([, id]) => [id, 'BRA'] as [string, string]),
    ...Object.values(TM_GUESTS).flat().map(([, id, , , country]) => [id, country] as [string, string]),
    ...Object.values(WIKI_GUESTS).flat().map(([, id, , , country]) => [id, country] as [string, string]),
  ])
  // Whoever has a photo in the FM numbering takes that id, which the game and face packs look for
  const fmIds = faces as Record<string, string>
  const players = [...sources.values()].map((source) => createPlayer(source, countryOfClub.get(source.clubId))).map((player) => {
    const fmId = fmIds[player.id]
    return fmId ? { ...player, id: `fm_${fmId}` } : player
  })
  const playerIds = new Map<string, string[]>()
  for (const p of players) playerIds.set(p.clubId!, [...(playerIds.get(p.clubId!) ?? []), p.id])

  const tradition = new Map(Object.entries(reputations as Record<string, number>))
  const crests = new Map<string, string>()

  const buildClub = (
    league: { id: string; country: string }, id: string, name: string, short: string,
    stadium: string, capacity: number, crest = id,
  ) => {
    const millions = eurosByClub.get(id)! / 1e6
    const fromSquad = 38 + 19 * Math.log10(millions)
    const reputation = Math.round(
      clamp(tradition.has(id) ? (fromSquad + tradition.get(id)!) / 2 : fromSquad, 40, 99),
    )
    const weeklyWage = players.reduce((sum, p) => sum + (p.clubId === id ? p.salary : 0), 0)
    // Clubs without a published total: a tenth of the squad's price
    const transferBudget =
      getRealTransferBudget(id) ?? Math.max(300_000, Math.round(millions) * 100_000)
    crests.set(id, `public/clubs/${crest}.png`)
    return {
      id, name, shortName: short, countryCode: league.country, competitionId: league.id,
      gender: 'male' as const, reputation,
      finances: {
        // The signings of a year and a quarter of wages
        balance: Math.round((transferBudget + weeklyWage * 13) / 100_000) * 100_000,
        weeklyWage, transferBudget,
        revenues: [], expenses: [], sponsors: [], debts: startingDebts(id, START),
      },
      stadium: { name: stadium, capacity, ...(ticketPrice(league.country) ? { ticketPrice: ticketPrice(league.country) } : {}) },
      tactics: { formation: '4-3-3', style: 'balanced', instructions: [], lineup: [], substitutes: [] },
      aiProfile: {
        type: reputation >= 85 ? 'buyer' : reputation >= 65 ? 'developer' : 'seller',
        spendingAggression: reputation, youthFocus: 60, tacticalPreference: 'balanced',
      },
      staffIds: [], playerIds: playerIds.get(id) ?? [],
      youthAcademy: { level: Math.max(1, Math.round(reputation / 10)) },
    }
  }
  const leagueClubs = LEAGUES.flatMap((league) =>
    league.tmId
      ? league.clubs.map(([tm, id, name, short, crest]) => {
          const row = tmClubs.get(String(tm))!
          return buildClub(league, id, name, short, row['stadium_name']!, Number(row['stadium_seats']), crest)
        })
      : SERIE_B.map(([page, id, name, short]) => buildClub(league, id, name, short, ...wiki.stadiums[page]!)),
  )
  const guests = CONTINENTAL_CUPS.flatMap((cup) => [
    ...(TM_GUESTS[cup.id] ?? []).map(([tm, id, name, short, country, crest]) => {
      const row = tmClubs.get(String(tm))!
      return buildClub({ id: cup.id, country }, id, name, short, row['stadium_name']!, Number(row['stadium_seats']), crest)
    }),
    ...(WIKI_GUESTS[cup.id] ?? []).map(([page, id, name, short, country, crest]) =>
      buildClub({ id: cup.id, country }, id, name, short, ...guestWiki.stadiums[page]!, crest)),
  ])
  const clubs = [...leagueClubs, ...guests]

  const database = withHabits(withVenuesAndCompanies({
    version: '1.0.0',
    database: {
      // Same id as the bundled base, which it replaces: the browser has no room for both.
      id: 'real-world-2026',
      name: 'Mundo Real 2026',
      description: `${clubs.length} clubes e ${players.length} jogadores em ${LEAGUES.length} ligas completas, Copa do Brasil e as copas continentais e mundial`,
      startDate: START,
      leagues: LEAGUES.map(({ id, name, country, tier }) => ({
        id, name, country, tier,
        clubIds: clubs.filter((club) => club.competitionId === id).map((club) => club.id),
        broadcast: leagueBroadcast(id, clubs.filter((club) => club.competitionId === id).length),
        ...(country === 'BRA' ? { foreignPlayerLimit: COPA_DO_BRASIL.foreignPlayerLimit } : {}),
        ...(LEAGUE_SEASONS[id] ? { season: LEAGUE_SEASONS[id] } : {}),
      })),
      cups: [COPA_DO_BRASIL, ...CONTINENTAL_CUPS],
    },
    clubs: clubs.map(withClubState),
    players,
  }))
  importPayloadSchema.parse(database)

  const zip = new JSZip()
  zip.file('patch.json', JSON.stringify({
    version: '1.0.0', name: database.database.name, author: 'Eleven Simulation',
    description:
      'Squads and values: transfermarkt-datasets (CC0, July 2026). Squads of Série B and of most guests of the continental cups: Wikipedia (CC BY-SA 4.0) and Wikidata (CC0), December 2026. Attributes estimated by Eleven Simulation. Photos from Wikimedia Commons: face-credits.json.',
  }, null, 2))
  zip.file('database.json', JSON.stringify(database))
  const withoutCrest: string[] = []
  for (const [id, file] of crests) {
    if (existsSync(file)) zip.file(`graphics/clubs/${id}.png`, readFileSync(file))
    else withoutCrest.push(id)
  }
  let photos = 0
  for (const { id } of players) {
    const file = id.startsWith('fm_') ? `face_${id.slice(3)}.png` : `${id}.jpg`
    if (!existsSync(`public/faces/${file}`)) continue
    zip.file(`graphics/faces/${file}`, readFileSync(`public/faces/${file}`))
    photos++
  }
  if (existsSync('public/faces/CREDITS.json')) {
    zip.file('face-credits.json', readFileSync('public/faces/CREDITS.json'))
  }
  console.log('photos', photos, 'of', players.length)
  writeFileSync(output, await zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' }))
  // The same base, without images, is the one new careers start with
  writeFileSync('public/databases/eleven-real-world-2026.json', JSON.stringify(database))

  const ability = new Map(players.map((p) => [p.id, calculateAbility(p)]))
  const top = (list: Player[], n: number) =>
    [...list].sort((a, b) => ability.get(b.id)! - ability.get(a.id)!).slice(0, n)
  const mean = (list: Player[]) => list.reduce((s, p) => s + ability.get(p.id)!, 0) / list.length
  for (const league of database.database.leagues) {
    const squads = league.clubIds.map((id) => players.filter((p) => p.clubId === id))
    console.log(league.id, squads.length, 'clubs', squads.flat().length, 'players, squads of',
      Math.min(...squads.map((s) => s.length)), 'to', Math.max(...squads.map((s) => s.length)),
      '| keepers min', Math.min(...squads.map((s) => s.filter((p) => p.positions[0]!.code === 'GK').length)),
      '|', squads.map((s, i) => [league.clubIds[i], mean(top(s, 16))] as const).sort((a, b) => b[1] - a[1])
        .map(([id, m]) => `${id} ${m.toFixed(0)}/${clubs.find((c) => c.id === id)!.reputation}`).join(', '))
  }
  for (const { id, countryCode, reputation } of guests) {
    const squad = players.filter((p) => p.clubId === id)
    console.log(`${id} ${countryCode} ${squad.length}p ${mean(top(squad, 16)).toFixed(0)}/${reputation}`)
  }
  console.log('best:', top(players, 25).map((p) => `${p.name} ${p.age} ${ability.get(p.id)!.toFixed(0)}/${p.hidden.potential}`).join(', '))
  console.log({ ...report, withoutCrest, jsonChars: JSON.stringify({ clubs, players, competitions: [] }).length, players: players.length })
}
