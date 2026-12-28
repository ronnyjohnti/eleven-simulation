import type { DatabaseDefinition } from '@eleven/database-schema'
import type { Club, Company, Venue, VenueOwner } from '@eleven/shared-types'
import { withOwnVenues } from '@eleven/simulation-engine'

/** Names by which people look for a stadium, and two spellings of the same one. */
const NAMES: Record<string, string> = {
  'Estádio Jornalista Mário Filho': 'Maracanã',
  'Estádio Governador Magalhães Pinto': 'Mineirão',
  'Estadio Garcilaso de la Vega': 'Estadio Garcilaso',
}

/** Bodies that own the stadium of a club, by the club. The rest belongs to who plays there. */
const PUBLIC_OWNERS: Record<string, string> = {
  flamengo: 'Governo do Rio de Janeiro',
  cruzeiro: 'Governo de Minas Gerais',
  bahia: 'Governo da Bahia',
  fortaleza: 'Governo do Ceará',
  crb: 'Governo de Alagoas',
  cuiaba: 'Governo de Mato Grosso',
  botafogo: 'Prefeitura do Rio de Janeiro',
  'red-bull-bragantino': 'Prefeitura de Bragança Paulista',
  mirassol: 'Prefeitura de Mirassol',
  chapecoense: 'Prefeitura de Chapecó',
  londrina: 'Prefeitura de Londrina',
  'sao-bernardo': 'Prefeitura de São Bernardo do Campo',
  'man-city': 'Manchester City Council',
  'west-ham': 'Greater London Authority',
  'real-sociedad': 'Ayuntamiento de San Sebastián',
  alaves: 'Ayuntamiento de Vitoria',
  girona: 'Ayuntamiento de Girona',
  'real-betis': 'Junta de Andalucía',
  mallorca: 'Ayuntamiento de Palma',
  'real-oviedo': 'Ayuntamiento de Oviedo',
  osasuna: 'Gobierno de Navarra',
  'rayo-vallecano': 'Comunidad de Madrid',
  getafe: 'Ayuntamiento de Getafe',
  'celta-vigo': 'Ayuntamiento de Vigo',
  napoli: 'Comune di Napoli',
  roma: 'Sport e Salute',
  lecce: 'Comune di Lecce',
  bologna: 'Comune di Bologna',
  como: 'Comune di Como',
  parma: 'Comune di Parma',
  cagliari: 'Comune di Cagliari',
  cremonese: 'Comune di Cremona',
  genoa: 'Comune di Genova',
  'hellas-verona': 'Comune di Verona',
  udinese: 'Comune di Udine',
  torino: 'Comune di Torino',
  pisa: 'Comune di Pisa',
  fiorentina: 'Comune di Firenze',
  frankfurt: 'Stadt Frankfurt',
  koln: 'Stadt Köln',
  stuttgart: 'Stadt Stuttgart',
  freiburg: 'Stadt Freiburg',
  'werder-bremen': 'Stadt Bremen',
  aldosivi: 'Municipalidad de General Pueyrredón',
  talleres: 'Provincia de Córdoba',
  'central-cordoba': 'Provincia de Santiago del Estero',
  psg: 'Ville de Paris',
  marseille: 'Ville de Marseille',
  monaco: 'Principauté de Monaco',
  lille: 'Métropole Européenne de Lille',
  nice: 'Ville de Nice',
  braga: 'Câmara Municipal de Braga',
  'club-brugge': 'Stad Brugge',
  'santa-fe': 'Alcaldía de Bogotá',
  'junior-barranquilla': 'Alcaldía de Barranquilla',
  tolima: 'Alcaldía de Ibagué',
  'independiente-medellin': 'Alcaldía de Medellín',
  'america-cali': 'Gobernación del Valle del Cauca',
  bucaramanga: 'Alcaldía de Bucaramanga',
  'city-torque': 'Intendencia de Montevideo',
  'coquimbo-unido': 'Municipalidad de Coquimbo',
  'universidad-de-chile': 'Instituto Nacional de Deportes',
  'audax-italiano': 'Municipalidad de La Florida',
  palestino: 'Municipalidad de La Cisterna',
  'universidad-catolica-ecu': 'Concentración Deportiva de Pichincha',
  melgar: 'Universidad Nacional de San Agustín',
  cusco: 'Instituto Peruano del Deporte',
  'universidad-central': 'Universidad Central de Venezuela',
  fcsb: 'Primăria București',
  'dinamo-zagreb': 'Grad Zagreb',
  'cruz-azul': 'Universidad Nacional Autónoma de México',
  'urawa-reds': 'Prefeitura de Saitama',
  ulsan: 'Prefeitura de Ulsan',
  'seattle-sounders': 'Washington State Public Stadium Authority',
}
/** Countries where the stadiums of the clubs of the base are public. */
const PUBLIC_COUNTRIES = ['BOL', 'VEN', 'EGY', 'MAR', 'TUN', 'KZ', 'IL']

const COMPANY_OWNERS: Record<string, string> = {
  inter: 'stadio-san-siro',
  sassuolo: 'mapei',
  ohiggins: 'codelco',
  cobresal: 'codelco',
  'mamelodi-sundowns': 'blue-bulls',
  ajax: 'stadion-amsterdam',
}

/** Stadiums of clubs that play in another one. */
const OTHER_STADIUMS: Venue[] = [
  ['laranjeiras', 'Laranjeiras', 4_300, 'fluminense', 'BRA', 'RJ', 'Rio de Janeiro'],
  ['gavea', 'Gávea', 4_000, 'flamengo', 'BRA', 'RJ', 'Rio de Janeiro'],
  ['parque-sao-jorge', 'Parque São Jorge', 9_000, 'corinthians', 'BRA', 'SP', 'São Paulo'],
  ['benito-villamarin', 'Benito Villamarín', 60_720, 'real-betis', 'ESP', undefined, 'Sevilla'],
].map(([id, name, capacity, clubId, countryCode, state, city]) => ({
  id: String(id),
  name: String(name),
  capacity: Number(capacity),
  owner: { type: 'club', clubId: String(clubId) },
  countryCode: String(countryCode),
  city: String(city),
  ...(state ? { state: String(state) } : {}),
}))

const company = (type: Company['type'], countryCode?: string) => (name: string): Company => ({
  id: name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, ''),
  name,
  type,
  ...(countryCode ? { countryCode } : {}),
})

export const COMPANIES: Company[] = [
  ...['Nike', 'Adidas', 'Puma', 'Umbro', 'New Balance', 'Kappa', 'Macron', 'Castore', 'Joma', 'Hummel'].map(
    company('supplier'),
  ),
  company('supplier', 'BRA')('Volt'),
  ...['Emirates', 'Qatar Airways', 'Spotify', 'Mastercard', 'Heineken', 'Visa', 'Coca-Cola', 'Betano'].map(
    company('brand'),
  ),
  ...['Superbet', 'Esportes da Sorte', 'Itaú', 'Banco BRB', 'Assaí', 'Vivo', 'Mercado Livre', 'Petrobras', 'Caixa'].map(
    company('brand', 'BRA'),
  ),
  ...['Standard Chartered', 'Barclays', 'Vodafone', 'Aviva'].map(company('brand', 'ENG')),
  ...['Santander', 'Telefónica', 'Repsol', 'Mahou'].map(company('brand', 'ESP')),
  ...['Eni', 'Barilla', 'Lete', 'UniCredit'].map(company('brand', 'ITA')),
  ...['Deutsche Telekom', 'Allianz', 'Volkswagen', 'SAP'].map(company('brand', 'GER')),
  ...['YPF', 'Quilmes', 'Banco Macro', 'Personal'].map(company('brand', 'ARG')),
  ...['Prime Video', 'Disney+'].map(company('tv')),
  ...['Globo', 'Premiere', 'Record', 'CazéTV', 'SBT', 'Band'].map(company('tv', 'BRA')),
  ...['Sky Sports', 'TNT Sports'].map(company('tv', 'ENG')),
  ...['Movistar Plus+', 'DAZN España'].map(company('tv', 'ESP')),
  ...['DAZN Italia', 'Sky Italia'].map(company('tv', 'ITA')),
  ...['Sky Deutschland', 'DAZN Deutschland'].map(company('tv', 'GER')),
  ...['ESPN Argentina', 'TNT Sports Argentina'].map(company('tv', 'ARG')),
  company('investor', 'ITA')('Stadio San Siro'),
  company('investor', 'ITA')('Mapei'),
  company('investor', 'CHI')('Codelco'),
  company('investor', 'RSA')('Blue Bulls'),
  company('investor', 'NED')('Stadion Amsterdam'),
]

const BROADCASTERS: Record<string, string[]> = {
  'br-serie-a': ['globo', 'premiere', 'record', 'cazetv', 'prime-video'],
}

function ownerOf(club: Club): VenueOwner {
  const body = PUBLIC_OWNERS[club.id]
  if (body) return { type: 'public', name: body }
  const companyId = COMPANY_OWNERS[club.id]
  if (companyId) return { type: 'company', companyId }
  return PUBLIC_COUNTRIES.includes(club.countryCode ?? '')
    ? { type: 'public' }
    : { type: 'club', clubId: club.id }
}

/** Stadiums with their owners, and the brands and television companies. Owners are an estimate. */
export function withVenuesAndCompanies<
  Base extends { database: DatabaseDefinition; clubs: Club[] },
>(base: Base): Base {
  const renamed = base.clubs.map((club) => ({
    ...club,
    stadium: { ...club.stadium, name: NAMES[club.stadium.name] ?? club.stadium.name },
  }))
  const { clubs, venues } = withOwnVenues(renamed)
  for (const venue of venues) {
    // Made from the first club that plays there; the shared ones never belong to it
    const club = clubs.find(({ stadiumId }) => stadiumId === venue.id)!
    const owner = ownerOf(club)
    if (owner.type !== 'club') venue.owner = owner
  }
  return {
    ...base,
    database: {
      ...base.database,
      leagues: base.database.leagues.map((league) => {
        const companyIds = BROADCASTERS[league.id]
        return league.broadcast && companyIds
          ? { ...league, broadcast: { ...league.broadcast, companyIds } }
          : league
      }),
      stadiums: [...venues, ...OTHER_STADIUMS],
      companies: COMPANIES,
    },
    clubs,
  }
}
