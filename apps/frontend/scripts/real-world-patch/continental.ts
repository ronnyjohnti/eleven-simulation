import type { CupDefinition, CupPhase } from '@eleven/shared-types'

export const LIBERTADORES_ID = 'sa-libertadores'
export const CHAMPIONS_ID = 'eu-champions-league'

/**
 * Clubs that only play the continental cups: their leagues are not in the game.
 * [Transfermarkt id, game id, name, short name, country, crest file in public/clubs]
 */
export const TM_GUESTS: Record<
  string,
  [tm: number, id: string, name: string, shortName: string, country: string, crest: string][]
> = {
  [CHAMPIONS_ID]: [
    [583, 'psg', 'Paris Saint-Germain', 'PSG', 'FRA', 'PSG'],
    [244, 'marseille', 'Olympique de Marseille', 'OM', 'FRA', 'MARSEILLE'],
    [162, 'monaco', 'AS Monaco', 'MON', 'FRA', 'MONACO'],
    [383, 'psv', 'PSV Eindhoven', 'PSV', 'NED', 'PSV'],
    [610, 'ajax', 'Ajax', 'AJA', 'NED', 'AJAX'],
    [336, 'sporting-cp', 'Sporting CP', 'SCP', 'POR', 'SPORTING'],
    [294, 'benfica', 'Benfica', 'SLB', 'POR', 'BENFICA'],
    [3948, 'union-saint-gilloise', 'Union Saint-Gilloise', 'USG', 'BEL', 'UNION_SAINT_GILLOISE'],
    [2282, 'club-brugge', 'Club Brugge', 'BRU', 'BEL', 'CLUB_BRUGGE'],
    [141, 'galatasaray', 'Galatasaray', 'GAL', 'TUR', 'GALATASARAY'],
    [62, 'slavia-prague', 'Slavia Praga', 'SLA', 'CZE', 'SLAVIA_PRAGUE'],
    [683, 'olympiacos', 'Olympiacos', 'OLY', 'GRE', 'OLYMPIACOS'],
    [190, 'copenhagen', 'FC Copenhagen', 'FCK', 'DEN', 'COPENHAGEN'],
    [501, 'bodo-glimt', 'Bodø/Glimt', 'BOD', 'NOR', 'BODØ_GLIMT'],
  ],
  [LIBERTADORES_ID]: [
    [11648, 'santa-fe', 'Independiente Santa Fe', 'SFE', 'COL', 'SANTA_FE'],
    [11854, 'junior-barranquilla', 'Junior Barranquilla', 'JUN', 'COL', 'JUNIOR_BARRANQUILLA'],
    [10503, 'tolima', 'Deportes Tolima', 'TOL', 'COL', 'DEPORTES_TOLIMA'],
    [10093, 'independiente-medellin', 'Independiente Medellín', 'DIM', 'COL', 'INDEPENDIENTE_MEDELLIN'],
  ],
}

/**
 * The ones without squads in the Transfermarkt data, by the title of their Wikipedia page. The
 * last number is a rough price of the whole squad, in millions of euros, for who has no price.
 */
export const WIKI_GUESTS: Record<
  string,
  [page: string, id: string, name: string, shortName: string, country: string, crest: string, millions: number][]
> = {
  [CHAMPIONS_ID]: [
    ['Pafos FC', 'pafos', 'Pafos', 'PAF', 'CY', 'PAFOS', 35],
    ['Qarabağ FK', 'qarabag', 'Qarabağ', 'QAR', 'AZ', 'QARABAG', 25],
    ['FC Kairat', 'kairat', 'Kairat Almaty', 'KAI', 'KZ', 'KAIRAT_ALMATY', 15],
  ],
  [LIBERTADORES_ID]: [
    ['Club Nacional de Football', 'nacional-uru', 'Nacional', 'NAC', 'URU', 'NACIONAL_URU', 22],
    ['Peñarol', 'penarol', 'Peñarol', 'PEN', 'URU', 'PENAROL', 25],
    ['Liverpool F.C. (Montevideo)', 'liverpool-uru', 'Liverpool Montevideo', 'LVM', 'URU', 'LIVERPOOL_URU', 10],
    ['Juventud de Las Piedras', 'juventud-uru', 'Juventud', 'JLP', 'URU', 'JUVENTUD_DE_LAS_PIEDRAS', 6],
    ['Cerro Porteño', 'cerro-porteno', 'Cerro Porteño', 'CCP', 'PAR', 'CERRO_PORTENO', 20],
    ['Club Libertad', 'libertad', 'Libertad', 'LIB', 'PAR', 'CLUB_LIBERTAD', 14],
    ['Club Guaraní', 'guarani-par', 'Guaraní', 'GPY', 'PAR', 'GUARANI_PAR', 8],
    ['Club 2 de Mayo', '2-de-mayo', '2 de Mayo', '2DM', 'PAR', '2_DE_MAYO', 5],
    ['Coquimbo Unido', 'coquimbo-unido', 'Coquimbo Unido', 'COQ', 'CHI', 'COQUIMBO_UNIDO', 12],
    ['Club Deportivo Universidad Católica', 'universidad-catolica', 'Universidad Católica', 'UCA', 'CHI', 'UNIVERSIDAD_CATOLICA', 17],
    ["O'Higgins F.C.", 'ohiggins', "O'Higgins", 'OHI', 'CHI', 'O_HIGGINS', 10],
    ['Huachipato FC', 'huachipato', 'Huachipato', 'HUA', 'CHI', 'HUACHIPATO', 9],
    ['Independiente del Valle', 'independiente-del-valle', 'Independiente del Valle', 'IDV', 'ECU', 'INDEPENDIENTE_DEL_VALLE', 22],
    ['LDU Quito', 'ldu-quito', 'LDU Quito', 'LDU', 'ECU', 'LDU_QUITO', 17],
    ['Barcelona S.C.', 'barcelona-ecu', 'Barcelona de Guayaquil', 'BSC', 'ECU', 'BARCELONA_GUAYAQUIL', 12],
    ['C.D. Universidad Católica (Ecuador)', 'universidad-catolica-ecu', 'Universidad Católica (EQU)', 'UCE', 'ECU', 'UNIVERSIDADE_CATOLICA_ECU', 8],
    ['Club Bolívar', 'bolivar', 'Bolívar', 'BOL', 'BOL', 'BOLIVAR', 14],
    ['Club Always Ready', 'always-ready', 'Always Ready', 'CAR', 'BOL', 'ALWAYS_READY', 8],
    ['C.A. Nacional Potosí', 'nacional-potosi', 'Nacional Potosí', 'NPO', 'BOL', 'NACIONAL_POTOSI', 3],
    ['The Strongest', 'the-strongest', 'The Strongest', 'STR', 'BOL', 'THE_STRONGEST', 5],
    ['Club Universitario de Deportes', 'universitario', 'Universitario', 'UNV', 'PER', 'UNIVERSITARIO', 13],
    ['Cusco FC', 'cusco', 'Cusco', 'CUS', 'PER', 'CUSCO', 6],
    ['Sporting Cristal', 'sporting-cristal', 'Sporting Cristal', 'CRI', 'PER', 'SPORTING_CRISTAL', 12],
    ['Club Alianza Lima', 'alianza-lima', 'Alianza Lima', 'ALI', 'PER', 'ALIANZA_LIMA', 13],
    ['Universidad Central de Venezuela F.C.', 'universidad-central', 'Universidad Central', 'UCV', 'VEN', 'UNIVERSIDAD_CENTRAL', 6],
    ['Deportivo La Guaira F.C.', 'deportivo-la-guaira', 'Deportivo La Guaira', 'DLG', 'VEN', 'DEPORTIVO_LA_GUAIRA', 6],
    ['Carabobo F.C.', 'carabobo', 'Carabobo', 'CBO', 'VEN', 'CARABOBO', 5],
    ['Deportivo Táchira F.C.', 'deportivo-tachira', 'Deportivo Táchira', 'TAC', 'VEN', 'DEPORTIVO_TACHIRA', 6],
  ],
}

const clubs = (...clubIds: string[]) => ({ from: 'clubs' as const, clubIds })
const places = (leagueId: string, first: number, last: number, ...clubIds: string[]) => ({
  from: 'league' as const,
  leagueId,
  places: [first, last] as [number, number],
  clubIds,
})

/** Two weeks for each phase and a single final. */
const knockout = (prizes: number[], weeks: number[][]): CupPhase[] =>
  weeks.map((legs, index) => ({
    weeks: legs,
    ...(index === 0 ? { draw: 'seeded' as const } : {}),
    ...(prizes[index] ? { prize: prizes[index] } : {}),
  }))

/**
 * Format, clubs and prizes of 2026, at R$ 5.20 a dollar. The weeks leave out the ones of the Copa
 * do Brasil, and everything ends with the shortest league of the game, the Argentine one.
 */
const LIBERTADORES: CupDefinition = {
  id: LIBERTADORES_ID,
  name: 'Copa Libertadores',
  country: '',
  foreignPlayerLimit: null,
  prizes: { champion: 130_000_000, runnerUp: 36_400_000 },
  discipline: { yellowCardBans: [{ yellowCards: 3, matches: 1 }], repeatEvery: 3 },
  phases: [
    {
      weeks: [1, 2],
      prize: 2_000_000,
      entries: [
        clubs('juventud-uru', '2-de-mayo', 'universidad-catolica-ecu', 'the-strongest',
          'alianza-lima', 'deportivo-tachira'),
      ],
    },
    {
      weeks: [6, 9],
      prize: 2_600_000,
      entries: [
        places('br-serie-a', 7, 8, 'botafogo', 'bahia'),
        places('arg-primera', 7, 7, 'argentinos-juniors'),
        clubs('ohiggins', 'huachipato', 'tolima', 'independiente-medellin', 'nacional-potosi',
          'barcelona-ecu', 'guarani-par', 'sporting-cristal', 'liverpool-uru', 'carabobo'),
      ],
    },
    { weeks: [10, 11], prize: 3_100_000 },
    {
      kind: 'groups',
      groups: 8,
      turns: 2,
      weeks: [12, 13, 14, 15, 16, 17],
      prize: 15_600_000,
      winPrize: 1_770_000,
      qualify: [{ places: [1, 2] }],
      entries: [
        places('br-serie-a', 1, 6, 'flamengo', 'corinthians', 'palmeiras', 'cruzeiro', 'mirassol',
          'fluminense'),
        places('arg-primera', 1, 6, 'lanus', 'platense', 'estudiantes', 'independiente-rivadavia',
          'rosario-central', 'boca-juniors'),
        clubs('nacional-uru', 'penarol', 'cerro-porteno', 'libertad', 'coquimbo-unido',
          'universidad-catolica', 'santa-fe', 'junior-barranquilla', 'independiente-del-valle',
          'ldu-quito', 'always-ready', 'bolivar', 'universitario', 'cusco', 'universidad-central',
          'deportivo-la-guaira'),
      ],
    },
    ...knockout([6_500_000, 8_840_000, 11_960_000], [[19, 20], [22, 23], [24, 25], [28]]),
  ],
}

/**
 * Format and clubs of 2025/26, the season of the European leagues of the base. The game counts
 * the money of the European clubs in the same numbers as the euros, so the prizes do too.
 */
const CHAMPIONS_LEAGUE: CupDefinition = {
  id: CHAMPIONS_ID,
  name: 'UEFA Champions League',
  country: '',
  foreignPlayerLimit: null,
  prizes: { champion: 25_000_000, runnerUp: 18_500_000 },
  discipline: { yellowCardBans: [{ yellowCards: 3, matches: 1 }], repeatEvery: 2, clearYellowsAfterRound: 4 },
  phases: [
    {
      kind: 'swiss',
      weeks: [1, 3, 5, 7, 9, 11, 13, 14],
      prize: 18_620_000,
      winPrize: 2_100_000,
      drawPrize: 700_000,
      qualify: [{ places: [1, 8], phase: 3 }, { places: [9, 24] }],
      entries: [
        places('eng-premier-league', 1, 6, 'liverpool', 'arsenal', 'man-city', 'chelsea',
          'newcastle', 'tottenham'),
        places('esp-la-liga', 1, 5, 'barcelona', 'real-madrid', 'atletico-madrid',
          'athletic-bilbao', 'villarreal'),
        places('ita-serie-a', 1, 4, 'napoli', 'inter', 'atalanta', 'juventus'),
        places('ger-bundesliga', 1, 4, 'bayern', 'leverkusen',
          'frankfurt', 'dortmund'),
        clubs(...[...TM_GUESTS[CHAMPIONS_ID]!, ...WIKI_GUESTS[CHAMPIONS_ID]!].map(([, id]) => id)),
      ],
    },
    { weeks: [16, 17], draw: 'seeded', prize: 1_000_000 },
    ...knockout([11_000_000, 12_500_000, 15_000_000], [[19, 20], [22, 23], [25, 26], [28]]),
  ],
}

export const CONTINENTAL_CUPS = [LIBERTADORES, CHAMPIONS_LEAGUE]
