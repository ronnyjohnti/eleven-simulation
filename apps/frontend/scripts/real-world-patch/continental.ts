import type { CupDefinition, CupPhase } from '@eleven/shared-types'

export const LIBERTADORES_ID = 'sa-libertadores'
export const CHAMPIONS_ID = 'eu-champions-league'
export const SUDAMERICANA_ID = 'sa-sudamericana'
export const EUROPA_ID = 'eu-europa-league'
export const WORLD_ID = 'world-club-cup'
export const SUPER_WORLD_ID = 'world-club-cup-32'
const COPA_DO_BRASIL_ID = 'br-copa'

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
    [3948, 'union-saint-gilloise', 'Union Saint-Gilloise', 'USG', 'BEL'],
    [2282, 'club-brugge', 'Club Brugge', 'BRU', 'BEL', 'CLUB_BRUGGE'],
    [141, 'galatasaray', 'Galatasaray', 'GAL', 'TUR', 'GALATASARAY'],
    [62, 'slavia-prague', 'Slavia Praga', 'SLA', 'CZE'],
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
  [EUROPA_ID]: [
    [1082, 'lille', 'Lille', 'LIL', 'FRA', 'LILLE'],
    [1041, 'lyon', 'Lyon', 'LYO', 'FRA', 'LYONNAIS'],
    [417, 'nice', 'Nice', 'NIC', 'FRA', 'OGC_NICE'],
    [720, 'porto', 'Porto', 'FCP', 'POR', 'FC_PORTO'],
    [1075, 'braga', 'Braga', 'BRG', 'POR', 'BRAGA'],
    [234, 'feyenoord', 'Feyenoord', 'FEY', 'NED', 'FEYENOORD'],
    [200, 'utrecht', 'Utrecht', 'UTR', 'NED', 'FC_UTRECHT'],
    [1435, 'go-ahead-eagles', 'Go Ahead Eagles', 'GAE', 'NED', 'GO_AHEAD_EAGLES'],
    [1184, 'genk', 'Genk', 'GNK', 'BEL', 'GENK'],
    [371, 'celtic', 'Celtic', 'CEL', 'SCO', 'CELTIC'],
    [124, 'rangers', 'Rangers', 'RAN', 'SCO', 'RANGERS'],
    [36, 'fenerbahce', 'Fenerbahçe', 'FEN', 'TUR', 'FENERBAHCE'],
    [1091, 'paok', 'PAOK', 'PAO', 'GRE', 'PAOK'],
    [265, 'panathinaikos', 'Panathinaikos', 'PTH', 'GRE', 'PANATHINAIKOS'],
    [409, 'salzburg', 'Red Bull Salzburg', 'RBS', 'AUT', 'SALZBURG'],
    [122, 'sturm-graz', 'Sturm Graz', 'STU', 'AUT', 'STURM_GRAZ'],
    [26, 'basel', 'Basel', 'BAS', 'SUI', 'BASEL'],
    [452, 'young-boys', 'Young Boys', 'YB', 'SUI', 'YOUNG_BOYS'],
    [419, 'dinamo-zagreb', 'Dinamo Zagreb', 'DZG', 'CRO', 'DINAMO_ZAGREB'],
    [159, 'crvena-zvezda', 'Estrela Vermelha', 'CZV', 'SRB', 'CRVENA_ZVEZDA'],
    [941, 'viktoria-plzen', 'Viktoria Plzeň', 'PLZ', 'CZE', 'VIKTORIA_PLZEN'],
    [301, 'fcsb', 'FCSB', 'FCS', 'RO', 'FCSB'],
    [865, 'midtjylland', 'Midtjylland', 'MID', 'DEN', 'MIDTJYLLAND'],
    [496, 'malmo', 'Malmö', 'MAL', 'SWE', 'MALMO'],
    [1100, 'brann', 'Brann', 'BRN', 'NOR', 'BRANN'],
  ],
  [SUDAMERICANA_ID]: [
    [8172, 'atletico-nacional', 'Atlético Nacional', 'ANA', 'COL', 'ATLETICO_NACIONAL'],
    [2352, 'america-cali', 'América de Cali', 'AMC', 'COL', 'AMERICA_CALI'],
    [6495, 'bucaramanga', 'Atlético Bucaramanga', 'BUC', 'COL', 'ATLETICO_BUCARAMANGA'],
    [2350, 'millonarios', 'Millonarios', 'MIL', 'COL', 'MILLONARIOS'],
  ],
  [WORLD_ID]: [
    [3711, 'cruz-azul', 'Cruz Azul', 'CAZ', 'MEX'],
    [18487, 'al-ahli', 'Al-Ahli', 'AHL', 'SA', 'AL_AHLI'],
  ],
  [SUPER_WORLD_ID]: [
    [1114, 'al-hilal', 'Al-Hilal', 'HIL', 'SA', 'AL_HILAL'],
    [828, 'urawa-reds', 'Urawa Red Diamonds', 'URA', 'JPN', 'URAWA_REDS'],
    [3535, 'ulsan', 'Ulsan HD', 'ULS', 'KOR', 'ULSAN_HD'],
    [2407, 'monterrey', 'Monterrey', 'MTY', 'MEX', 'MONTERREY'],
    [4035, 'pachuca', 'Pachuca', 'PAC', 'MEX', 'PACHUCA'],
    [51828, 'lafc', 'Los Angeles FC', 'LAF', 'USA'],
    [9636, 'seattle-sounders', 'Seattle Sounders', 'SEA', 'USA', 'SEATTLE_SOUNDERS'],
    [69261, 'inter-miami', 'Inter Miami', 'MIA', 'USA', 'INTER_MIAMI'],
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
  [EUROPA_ID]: [
    ['Ferencvárosi TC', 'ferencvaros', 'Ferencváros', 'FTC', 'HU', 'FERENCVAROS', 45],
    ['Maccabi Tel Aviv F.C.', 'maccabi-tel-aviv', 'Maccabi Tel Aviv', 'MTA', 'IL', 'MACCABI_TEL_AVIV', 30],
    ['PFC Ludogorets Razgrad', 'ludogorets', 'Ludogorets', 'LUD', 'BG', 'LUDOGORETS', 30],
  ],
  [SUDAMERICANA_ID]: [
    ['C.D. San Antonio Bulo Bulo', 'san-antonio-bulo-bulo', 'San Antonio Bulo Bulo', 'SAB', 'BOL', 'SAN_ANTONIO_BULO_BULO', 3],
    ['Club Blooming', 'blooming', 'Blooming', 'BLO', 'BOL', 'BLOOMING', 4],
    ['Club Independiente Petrolero', 'independiente-petrolero', 'Independiente Petrolero', 'INP', 'BOL', 'INDEPENDIENTE_PETROLERO', 3],
    ['Club Deportivo Guabirá', 'guabira', 'Guabirá', 'GUA', 'BOL', 'GUABIRÁ', 3],
    ['Club Universidad de Chile', 'universidad-de-chile', 'Universidad de Chile', 'UCH', 'CHI', 'UNIVERSIDAD_CHILE', 18],
    ['Audax Italiano', 'audax-italiano', 'Audax Italiano', 'AUD', 'CHI', 'AUDAX_ITALIANO', 9],
    ['Club Deportivo Palestino', 'palestino', 'Palestino', 'PAL', 'CHI', 'PALESTINO', 8],
    ['C.D. Cobresal', 'cobresal', 'Cobresal', 'COB', 'CHI', 'COBRESAL', 6],
    ['Orense S.C.', 'orense', 'Orense', 'ORE', 'ECU', 'ORENSE', 6],
    ['Libertad F.C. (Ecuador)', 'libertad-ecu', 'Libertad (EQU)', 'LIE', 'ECU', 'LIBERTAD_FC', 5],
    ['C.S.D. Macará', 'macara', 'Macará', 'MAC', 'ECU', 'MACARA', 5],
    ['Deportivo Cuenca', 'deportivo-cuenca', 'Deportivo Cuenca', 'CUE', 'ECU', 'DEPORTIVO_CUENCA', 5],
    ['Sportivo Trinidense', 'sportivo-trinidense', 'Sportivo Trinidense', 'TRI', 'PAR', 'SPORTIVO_TRINIDENSE', 6],
    ['Club Nacional', 'nacional-par', 'Nacional (PAR)', 'NPY', 'PAR', 'NACIONAL_ASSUNCION', 7],
    ['Sportivo Ameliano', 'sportivo-ameliano', 'Sportivo Ameliano', 'AME', 'PAR', 'SPORTIVO_AMELIANO', 6],
    ['Club Olimpia', 'olimpia', 'Olimpia', 'OLI', 'PAR', 'CLUB_OLIMPIA', 17],
    ['Alianza Atlético', 'alianza-atletico', 'Alianza Atlético', 'AAS', 'PER', 'ALIANZA_ATLETICO', 5],
    ['FBC Melgar', 'melgar', 'Melgar', 'MEL', 'PER', 'MELGAR', 8],
    ['Deportivo Garcilaso', 'deportivo-garcilaso', 'Deportivo Garcilaso', 'GAR', 'PER', 'DEPORTIVO_GARCILASO', 5],
    ['Cienciano', 'cienciano', 'Cienciano', 'CIE', 'PER', 'CIENCIANO', 6],
    ['Defensor Sporting', 'defensor-sporting', 'Defensor Sporting', 'DEF', 'URU', 'DEFENSOR_SPORTING', 10],
    ['Boston River', 'boston-river', 'Boston River', 'BRI', 'URU', 'BOSTON_RIVER', 6],
    ['Racing Club de Montevideo', 'racing-uru', 'Racing Montevideo', 'RAM', 'URU', 'CLUB_RACING_MONTIVIDEO', 7],
    ['Montevideo City Torque', 'city-torque', 'Montevideo City Torque', 'MCT', 'URU', 'MONTEVIDEO_CITY_TORQUE', 10],
    ['Academia Puerto Cabello', 'puerto-cabello', 'Puerto Cabello', 'APC', 'VEN', 'PUERTO_CABELLO', 6],
    ['Monagas S.C.', 'monagas', 'Monagas', 'MON', 'VEN', 'MONAGAS', 4],
    ['Caracas F.C.', 'caracas', 'Caracas', 'CCS', 'VEN', 'CARACAS_FC', 6],
    ['Metropolitanos F.C.', 'metropolitanos', 'Metropolitanos', 'MET', 'VEN', 'METROPOLITANOS', 4],
  ],
  [WORLD_ID]: [
    ['Pyramids FC', 'pyramids', 'Pyramids', 'PYR', 'EGY', 'PYRAMIDS', 18],
    ['Auckland City FC', 'auckland-city', 'Auckland City', 'AKL', 'NZ', 'AUCKLAND_CITY', 2],
  ],
  [SUPER_WORLD_ID]: [
    ['Al Ain FC', 'al-ain', 'Al Ain', 'AIN', 'AE', 'AL_AIN', 45],
    ['Al Ahly SC', 'al-ahly', 'Al Ahly', 'ALA', 'EGY', 'AL_AHLY', 40],
    ['Wydad AC', 'wydad', 'Wydad Casablanca', 'WAC', 'MAR', 'WYDAD', 17],
    ['Espérance Sportive de Tunis', 'esperance', 'Espérance de Tunis', 'EST', 'TUN', 'ESPERANCE', 17],
    ['Mamelodi Sundowns F.C.', 'mamelodi-sundowns', 'Mamelodi Sundowns', 'SUN', 'RSA', 'SUNDOWNS', 30],
  ],
}

const clubs = (...clubIds: string[]) => ({ from: 'clubs' as const, clubIds })
const places = (leagueId: string, first: number, last: number, ...clubIds: string[]) => ({
  from: 'league' as const,
  leagueId,
  places: [first, last] as [number, number],
  clubIds,
})

/** The champion of another cup, or the best of a league when that place is free. */
const championOf = (cupId: string, leagueId: string, clubId: string) => ({
  from: 'cup' as const,
  cupId,
  leagueId,
  clubIds: [clubId],
})
/** The runner-up, on the same terms. */
const runnerUpOf = (cupId: string, leagueId: string, clubId: string) => ({
  ...championOf(cupId, leagueId, clubId),
  place: 'runnerUp' as const,
})
const guestsOf = (cupId: string) =>
  [...(TM_GUESTS[cupId] ?? []), ...(WIKI_GUESTS[cupId] ?? [])].map(([, id]) => id)

/**
 * Two weeks for each phase and a single final. CONMEBOL plays extra time only in the final; UEFA
 * and FIFA, in every tie.
 */
const knockout = (
  prizes: number[],
  weeks: number[][],
  extraTime: 'always' | 'final',
): CupPhase[] =>
  weeks.map((legs, index) => ({
    weeks: legs,
    ...(extraTime === 'always' || index === weeks.length - 1 ? { extraTime: true } : {}),
    ...(index === 0 ? { draw: 'seeded' as const } : {}),
    ...(prizes[index] ? { prize: prizes[index] } : {}),
  }))

/**
 * Real dates of 2026 in South America and of 2025/26 in Europe. The weeks of each cup are counted
 * from its first match, and the ones of the Copa do Brasil, from two weeks later than these.
 */
const SOUTH_AMERICA = { start: '01-01', firstMatch: '02-01' }
const EUROPE = { start: '07-01', firstMatch: '09-14', lastMatch: '06-05' }

/**
 * Format, clubs and prizes of 2026. The champion and the runner-up of the
 * Copa do Brasil have places of their own; in 2026 the second one was of Botafogo, by the league.
 */
const LIBERTADORES: CupDefinition = {
  id: LIBERTADORES_ID,
  name: 'Copa Libertadores',
  country: '',
  foreignPlayerLimit: null,
  season: SOUTH_AMERICA,
  currency: 'USD',
  prizes: { champion: 25_000_000, runnerUp: 7_000_000 },
  discipline: { yellowCardBans: [{ yellowCards: 3, matches: 1 }], repeatEvery: 3 },
  phases: [
    {
      weeks: [0, 1],
      prize: 385_000,
      entries: [
        clubs('juventud-uru', '2-de-mayo', 'universidad-catolica-ecu', 'the-strongest',
          'alianza-lima', 'deportivo-tachira'),
      ],
    },
    {
      weeks: [2, 3],
      prize: 500_000,
      entries: [
        runnerUpOf(COPA_DO_BRASIL_ID, 'br-serie-a', 'botafogo'),
        places('br-serie-a', 5, 5, 'bahia'),
        places('arg-primera', 6, 6, 'argentinos-juniors'),
        clubs('ohiggins', 'huachipato', 'tolima', 'independiente-medellin', 'nacional-potosi',
          'barcelona-ecu', 'guarani-par', 'sporting-cristal', 'liverpool-uru', 'carabobo'),
      ],
    },
    { weeks: [4, 5], prize: 595_000 },
    {
      kind: 'groups',
      groups: 8,
      turns: 2,
      weeks: [9, 10, 12, 13, 15, 16],
      prize: 3_000_000,
      winPrize: 340_000,
      qualify: [{ places: [1, 2] }],
      entries: [
        championOf(LIBERTADORES_ID, 'br-serie-a', 'flamengo'),
        championOf(COPA_DO_BRASIL_ID, 'br-serie-a', 'corinthians'),
        championOf(SUDAMERICANA_ID, 'arg-primera', 'lanus'),
        places('br-serie-a', 1, 4, 'palmeiras', 'cruzeiro', 'mirassol', 'fluminense'),
        places('arg-primera', 1, 5, 'platense', 'estudiantes', 'independiente-rivadavia',
          'rosario-central', 'boca-juniors'),
        clubs('nacional-uru', 'penarol', 'cerro-porteno', 'libertad', 'coquimbo-unido',
          'universidad-catolica', 'santa-fe', 'junior-barranquilla', 'independiente-del-valle',
          'ldu-quito', 'always-ready', 'bolivar', 'universitario', 'cusco', 'universidad-central',
          'deportivo-la-guaira'),
      ],
    },
    ...knockout([1_250_000, 1_700_000, 2_300_000], [[27, 28], [31, 32], [36, 37], [42]], 'final'),
  ],
}

/**
 * Format and clubs of 2025/26, the season of the European leagues of the base.
 */
const CHAMPIONS_LEAGUE: CupDefinition = {
  id: CHAMPIONS_ID,
  name: 'UEFA Champions League',
  country: '',
  foreignPlayerLimit: null,
  season: EUROPE,
  championPhase: 1,
  currency: 'EUR',
  prizes: { champion: 25_000_000, runnerUp: 18_500_000 },
  discipline: { yellowCardBans: [{ yellowCards: 3, matches: 1 }], repeatEvery: 2, clearYellowsAfterRound: 4 },
  phases: [
    {
      kind: 'swiss',
      weeks: [0, 2, 5, 7, 10, 12, 18, 19],
      prize: 18_620_000,
      winPrize: 2_100_000,
      drawPrize: 700_000,
      qualify: [{ places: [1, 8], phase: 3 }, { places: [9, 24] }],
      entries: [
        championOf(EUROPA_ID, 'eng-premier-league', 'tottenham'),
        places('eng-premier-league', 1, 5, 'liverpool', 'arsenal', 'man-city', 'chelsea',
          'newcastle'),
        places('esp-la-liga', 1, 5, 'barcelona', 'real-madrid', 'atletico-madrid',
          'athletic-bilbao', 'villarreal'),
        places('ita-serie-a', 1, 4, 'napoli', 'inter', 'atalanta', 'juventus'),
        places('ger-bundesliga', 1, 4, 'bayern', 'leverkusen',
          'frankfurt', 'dortmund'),
        clubs(...guestsOf(CHAMPIONS_ID)),
      ],
    },
    { weeks: [22, 23], draw: 'seeded', extraTime: true, prize: 1_000_000 },
    ...knockout([11_000_000, 12_500_000, 15_000_000], [[25, 26], [29, 30], [32, 33], [36]], 'always'),
  ],
}

/**
 * Clubs and prizes of 2026. The last qualifying phase of the Libertadores sends four clubs to the
 * groups, and the third places of its groups play the runners-up of this cup.
 */
const SUDAMERICANA: CupDefinition = {
  id: SUDAMERICANA_ID,
  name: 'Copa Sul-Americana',
  country: '',
  foreignPlayerLimit: null,
  season: SOUTH_AMERICA,
  notInCups: [LIBERTADORES_ID],
  currency: 'USD',
  prizes: { champion: 10_000_000, runnerUp: 2_500_000 },
  discipline: { yellowCardBans: [{ yellowCards: 3, matches: 1 }], repeatEvery: 3 },
  phases: [
    { weeks: [4], prize: 230_000, entries: [clubs(...guestsOf(SUDAMERICANA_ID))] },
    {
      kind: 'groups',
      groups: 8,
      turns: 2,
      weeks: [9, 10, 12, 13, 15, 16],
      prize: 300_000,
      winPrize: 125_000,
      qualify: [{ places: [1, 1], phase: 4 }, { places: [2, 2] }],
      entries: [
        places('br-serie-a', 1, 6, 'sao-paulo', 'gremio', 'red-bull-bragantino', 'atletico-mineiro',
          'santos', 'vasco'),
        places('arg-primera', 1, 6, 'river-plate', 'racing', 'deportivo-riestra', 'san-lorenzo',
          'tigre', 'barracas-central'),
        { from: 'cupPhase', cupId: LIBERTADORES_ID, phase: 3, clubs: 4 },
      ],
    },
    {
      weeks: [22, 23],
      draw: 'seeded',
      prize: 500_000,
      entries: [
        { from: 'cupPhase', cupId: LIBERTADORES_ID, phase: 4, places: [3, 3], clubs: 8 },
      ],
    },
    ...knockout([600_000, 700_000, 800_000], [[27, 28], [31, 32], [36, 37], [41]], 'final'),
  ],
}

/** Clubs of 2025/26, on the dates of the Champions League. */
const EUROPA_LEAGUE: CupDefinition = {
  id: EUROPA_ID,
  name: 'UEFA Europa League',
  country: '',
  foreignPlayerLimit: null,
  season: EUROPE,
  daysAfterLeague: 4,
  notInCups: [CHAMPIONS_ID],
  currency: 'EUR',
  prizes: { champion: 13_000_000, runnerUp: 7_000_000 },
  discipline: { yellowCardBans: [{ yellowCards: 3, matches: 1 }], repeatEvery: 2, clearYellowsAfterRound: 4 },
  phases: [
    {
      kind: 'swiss',
      weeks: [0, 2, 5, 7, 10, 12, 18, 19],
      prize: 4_310_000,
      winPrize: 450_000,
      drawPrize: 150_000,
      qualify: [{ places: [1, 8], phase: 3 }, { places: [9, 24] }],
      entries: [
        places('eng-premier-league', 1, 2, 'aston-villa', 'nottingham-forest'),
        places('esp-la-liga', 1, 2, 'real-betis', 'celta-vigo'),
        places('ita-serie-a', 1, 2, 'roma', 'bologna'),
        places('ger-bundesliga', 1, 2, 'freiburg', 'stuttgart'),
        clubs(...guestsOf(EUROPA_ID)),
      ],
    },
    { weeks: [22, 23], draw: 'seeded', extraTime: true, prize: 300_000 },
    ...knockout([1_750_000, 2_500_000, 4_200_000], [[25, 26], [29, 30], [32, 33], [35]], 'always'),
  ],
}

/**
 * The Intercontinental Cup, the tournament of the continental champions that is played every year.
 * It comes after the final of the Libertadores, two days after the matches of the other cups.
 * Prizes shared by phase to add up to what FIFA paid in 2025.
 */
const WORLD_CUP: CupDefinition = {
  id: WORLD_ID,
  name: 'Mundial de Clubes (Copa Intercontinental)',
  country: '',
  foreignPlayerLimit: null,
  daysAfterLeague: 5,
  season: { start: '12-01' },
  currency: 'USD',
  prizes: { champion: 1_000_000, runnerUp: 0 },
  discipline: { yellowCardBans: [{ yellowCards: 2, matches: 1 }], repeatEvery: 2 },
  phases: [
    { name: 'Primeira fase', weeks: [0], extraTime: true, prize: 1_000_000, entries: [clubs('auckland-city', 'pyramids')] },
    {
      name: 'Segunda fase',
      weeks: [1],
      extraTime: true,
      prize: 1_000_000,
      entries: [
        clubs('al-ahli', 'cruz-azul'),
        { from: 'cup', cupId: LIBERTADORES_ID, clubIds: ['flamengo'] },
      ],
    },
    { weeks: [2], extraTime: true, prize: 500_000 },
    {
      weeks: [3],
      extraTime: true,
      prize: 2_500_000,
      entries: [{ from: 'cup', cupId: CHAMPIONS_ID, clubIds: ['psg'] }],
    },
  ],
}

/** Millions of dollars. */
const usd = (millions: number) => Math.round(millions * 1_000_000)

/**
 * The Club World Cup of 32 clubs, every four years since 2025, whose clubs and prizes it follows.
 * The next ones go to the champions of the four seasons before and then to the best campaigns,
 * with two clubs for each country. The other continents keep the clubs of 2025.
 */
const SUPER_WORLD_CUP: CupDefinition = {
  id: SUPER_WORLD_ID,
  name: 'Supermundial de Clubes',
  country: '',
  foreignPlayerLimit: null,
  daysAfterLeague: 5,
  season: { start: '06-10', everyYears: 4, editionYear: 2025 },
  currency: 'USD',
  prizes: { champion: usd(40), runnerUp: usd(30) },
  discipline: { yellowCardBans: [{ yellowCards: 2, matches: 1 }], repeatEvery: 2, clearYellowsAfterRound: 3 },
  phases: [
    {
      kind: 'groups',
      groups: 8,
      turns: 1,
      weeks: [0, 1, 2],
      prize: usd(15),
      winPrize: usd(2),
      drawPrize: usd(1),
      qualify: [{ places: [1, 2] }],
      entries: [
        {
          from: 'champions',
          cupId: CHAMPIONS_ID,
          editions: 4,
          clubs: 12,
          perCountry: 2,
          clubIds: ['chelsea', 'real-madrid', 'man-city', 'bayern', 'psg', 'inter', 'porto',
            'benfica', 'dortmund', 'juventus', 'atletico-madrid', 'salzburg'],
        },
        {
          from: 'champions',
          cupId: LIBERTADORES_ID,
          editions: 4,
          clubs: 6,
          perCountry: 2,
          clubIds: ['palmeiras', 'flamengo', 'fluminense', 'botafogo', 'river-plate', 'boca-juniors'],
        },
        clubs(...guestsOf(SUPER_WORLD_ID), 'auckland-city'),
      ],
    },
    ...knockout([usd(7.5), usd(13.125), usd(21)], [[3], [4], [5], [6]], 'always'),
  ],
}

export const CONTINENTAL_CUPS = [
  LIBERTADORES,
  CHAMPIONS_LEAGUE,
  SUDAMERICANA,
  EUROPA_LEAGUE,
  WORLD_CUP,
  SUPER_WORLD_CUP,
]
