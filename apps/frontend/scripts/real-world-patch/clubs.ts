/** [Transfermarkt id, game id, name, short name, crest file in public/clubs when it is not the id] */
export type ClubRow = [tm: number, id: string, name: string, shortName: string, crest?: string]

export const LEAGUES: {
  id: string
  tmId: string | null
  name: string
  country: string
  tier: number
  clubs: ClubRow[]
}[] = [
  {
    id: 'br-serie-a', tmId: 'BRA1', name: 'Brasileirão Série A', country: 'BRA', tier: 1,
    clubs: [
      [614, 'flamengo', 'Flamengo', 'FLA'], [1023, 'palmeiras', 'Palmeiras', 'PAL'],
      [609, 'cruzeiro', 'Cruzeiro', 'CRU'], [2462, 'fluminense', 'Fluminense', 'FLU'],
      [679, 'athletico-paranaense', 'Athletico Paranaense', 'CAP'], [10010, 'bahia', 'Bahia', 'BAH'],
      [330, 'atletico-mineiro', 'Atlético Mineiro', 'CAM'],
      [8793, 'red-bull-bragantino', 'Red Bull Bragantino', 'RBB'], [221, 'santos', 'Santos', 'SAN'],
      [585, 'sao-paulo', 'São Paulo', 'SAO'], [537, 'botafogo', 'Botafogo', 'BOT'],
      [776, 'coritiba', 'Coritiba', 'CFC'], [978, 'vasco', 'Vasco da Gama', 'VAS'],
      [3876, 'mirassol', 'Mirassol', 'MIR'], [2125, 'vitoria', 'Vitória', 'VIT'],
      [6600, 'internacional', 'Internacional', 'INT'], [199, 'corinthians', 'Corinthians', 'COR'],
      [210, 'gremio', 'Grêmio', 'GRE'], [10997, 'remo', 'Remo', 'REM'],
      [17776, 'chapecoense', 'Chapecoense', 'CHA'],
    ],
  },
  {
    // Not in the Transfermarkt data: the squads come from Wikipedia, by page title.
    id: 'br-serie-b', tmId: null, name: 'Brasileirão Série B', country: 'BRA', tier: 2, clubs: [],
  },
  {
    id: 'eng-premier-league', tmId: 'GB1', name: 'Premier League (Inglaterra)', country: 'ENG', tier: 1,
    clubs: [
      [281, 'man-city', 'Manchester City', 'MCI'], [11, 'arsenal', 'Arsenal', 'ARS'],
      [31, 'liverpool', 'Liverpool', 'LIV'], [631, 'chelsea', 'Chelsea', 'CHE'],
      [985, 'man-utd', 'Manchester United', 'MUN'], [148, 'tottenham', 'Tottenham', 'TOT'],
      [762, 'newcastle', 'Newcastle United', 'NEW'], [405, 'aston-villa', 'Aston Villa', 'AVL'],
      [1132, 'burnley', 'Burnley', 'BUR', 'BURNLEY'], [1148, 'brentford', 'Brentford', 'BRE', 'BRENTFORD'],
      [1237, 'brighton', 'Brighton & Hove Albion', 'BHA', 'BRIGHTON_ALBION'],
      [289, 'sunderland', 'Sunderland', 'SUN', 'SUNDERLAND'], [29, 'everton', 'Everton', 'EVE', 'EVERTON_FC'],
      [379, 'west-ham', 'West Ham United', 'WHU', 'WEST_HAM'], [399, 'leeds', 'Leeds United', 'LEE', 'LEEDS'],
      [543, 'wolves', 'Wolverhampton Wanderers', 'WOL', 'WOLVES'],
      [703, 'nottingham-forest', 'Nottingham Forest', 'NFO', 'NOTTINGHAM_FOREST'],
      [873, 'crystal-palace', 'Crystal Palace', 'CRY', 'CRYSTAL_PALACE'],
      [931, 'fulham', 'Fulham', 'FUL', 'FULHAM'], [989, 'bournemouth', 'Bournemouth', 'BOU', 'BOURNEMOUTH'],
    ],
  },
  {
    id: 'esp-la-liga', tmId: 'ES1', name: 'La Liga (Espanha)', country: 'ESP', tier: 1,
    clubs: [
      [418, 'real-madrid', 'Real Madrid', 'RMA'], [131, 'barcelona', 'Barcelona', 'BAR'],
      [13, 'atletico-madrid', 'Atlético de Madrid', 'ATM'], [681, 'real-sociedad', 'Real Sociedad', 'RSO'],
      [1050, 'villarreal', 'Villarreal', 'VIL'], [368, 'sevilla', 'Sevilla', 'SEV'],
      [1049, 'valencia', 'Valencia', 'VAL', 'VALENCIA_CF'], [1108, 'alaves', 'Deportivo Alavés', 'ALA', 'DEPORTIVO_ALAVES'],
      [12321, 'girona', 'Girona', 'GIR', 'GIRONA_FC'], [150, 'real-betis', 'Real Betis', 'BET', 'REAL_BETIS_B'],
      [1531, 'elche', 'Elche', 'ELC', 'CF_ELCHE'], [237, 'mallorca', 'Mallorca', 'MLL', 'RCD_MALLORCA'],
      [2497, 'real-oviedo', 'Real Oviedo', 'OVI', 'REAL_OVIEDO'], [331, 'osasuna', 'Osasuna', 'OSA', 'CA_OSASUNA'],
      [3368, 'levante', 'Levante', 'LEV', 'LEVANTE_UD'], [367, 'rayo-vallecano', 'Rayo Vallecano', 'RAY', 'RAYO_VALLECANO_M'],
      [3709, 'getafe', 'Getafe', 'GET', 'GETAFE_CF'], [621, 'athletic-bilbao', 'Athletic Bilbao', 'ATB', 'ATLHETIC_CLUB_BILBAO'],
      [714, 'espanyol', 'Espanyol', 'ESP', 'RCD_ESPANYOL'], [940, 'celta-vigo', 'Celta de Vigo', 'CEL', 'RC_CELTA_VIGO'],
    ],
  },
  {
    id: 'ita-serie-a', tmId: 'IT1', name: 'Serie A (Itália)', country: 'ITA', tier: 1,
    clubs: [
      [46, 'inter', 'Inter de Milão', 'INT'], [5, 'milan', 'Milan', 'MIL'], [506, 'juventus', 'Juventus', 'JUV'],
      [6195, 'napoli', 'Napoli', 'NAP'], [12, 'roma', 'Roma', 'ROM'], [800, 'atalanta', 'Atalanta', 'ATA'],
      [1005, 'lecce', 'Lecce', 'LEC', 'LECCE'], [1025, 'bologna', 'Bologna', 'BOL', 'BOLOGNA_FC'],
      [1047, 'como', 'Como', 'COM', 'COMO_FC'], [130, 'parma', 'Parma', 'PAR', 'PARMA'],
      [1390, 'cagliari', 'Cagliari', 'CAG', 'CAGLIARI'], [2239, 'cremonese', 'Cremonese', 'CRE', 'CREMONESE'],
      [252, 'genoa', 'Genoa', 'GEN', 'GENOA'], [276, 'hellas-verona', 'Hellas Verona', 'VER', 'HELLAS_VERONA'],
      [398, 'lazio', 'Lazio', 'LAZ', 'LAZIO'], [410, 'udinese', 'Udinese', 'UDI', 'UDINESE_CALCIO'],
      [416, 'torino', 'Torino', 'TOR', 'TORINO_FC'], [4172, 'pisa', 'Pisa', 'PIS', 'PISA'],
      [430, 'fiorentina', 'Fiorentina', 'FIO', 'FIORENTINA'], [6574, 'sassuolo', 'Sassuolo', 'SAS', 'SASSUOLO'],
    ],
  },
  {
    id: 'ger-bundesliga', tmId: 'L1', name: 'Bundesliga (Alemanha)', country: 'GER', tier: 1,
    clubs: [
      [27, 'bayern', 'Bayern de Munique', 'BAY'], [16, 'dortmund', 'Borussia Dortmund', 'BVB'],
      [15, 'leverkusen', 'Bayer Leverkusen', 'B04'], [23826, 'rb-leipzig', 'RB Leipzig', 'RBL'],
      [79, 'stuttgart', 'Stuttgart', 'VFB'], [24, 'frankfurt', 'Eintracht Frankfurt', 'SGE'],
      [167, 'augsburg', 'Augsburg', 'FCA', 'FC_AUGSBURG'],
      [18, 'monchengladbach', 'Borussia Mönchengladbach', 'BMG', 'BORUSSIA_MONCH'],
      [2036, 'heidenheim', 'Heidenheim', 'HDH', 'HEIDENHEIM'], [3, 'koln', 'Colônia', 'KOE', 'FC_KOLN'],
      [35, 'st-pauli', 'St. Pauli', 'STP', 'ST_PAULI'], [39, 'mainz', 'Mainz 05', 'M05', 'MAINZ_05'],
      [41, 'hamburgo', 'Hamburgo', 'HSV', 'HAMBURGER'], [533, 'hoffenheim', 'Hoffenheim', 'TSG', 'TSG_HOFFENHEIM'],
      [60, 'freiburg', 'Freiburg', 'SCF', 'FREIBURG'], [82, 'wolfsburg', 'Wolfsburg', 'WOB', 'WOLFSBURG'],
      [86, 'werder-bremen', 'Werder Bremen', 'SVW', 'WERDER_BREMEN'],
      [89, 'union-berlin', 'Union Berlin', 'FCU', 'FC_UNION_BERLIN'],
    ],
  },
  {
    id: 'arg-primera', tmId: 'ARG1', name: 'Liga Profesional (Argentina)', country: 'ARG', tier: 1,
    clubs: [
      [209, 'river-plate', 'River Plate', 'RIV'], [189, 'boca-juniors', 'Boca Juniors', 'BOC'],
      [1444, 'racing', 'Racing', 'RAC'], [1234, 'independiente', 'Independiente', 'IND'],
      [288, 'estudiantes', 'Estudiantes de La Plata', 'EST'], [1775, 'san-lorenzo', 'San Lorenzo', 'SLO'],
      [1029, 'velez', 'Vélez Sarsfield', 'VEL', 'CA_VELEZ_SARSFIELD'],
      [1030, 'argentinos-juniors', 'Argentinos Juniors', 'ARJ', 'ARGENTINOS_JRS'],
      [1106, 'gimnasia-la-plata', 'Gimnasia La Plata', 'GLP', 'GIMNASIA_LA_PLATA'],
      [11831, 'tigre', 'Tigre', 'TIG', 'TIGRE_FC'], [12179, 'independiente-rivadavia', 'Independiente Rivadavia', 'IRV', 'CS_INDEPENDIENTE_RIVADAVIA'],
      [12301, 'aldosivi', 'Aldosivi', 'ALD', 'CA_ALDOSIVI'], [12454, 'sarmiento', 'Sarmiento', 'SAR', 'CA_SARMIENTO'],
      [1286, 'newells', "Newell's Old Boys", 'NOB', 'NEWELLS_OLD_BOYS'],
      [1418, 'rosario-central', 'Rosario Central', 'ROS', 'CA_ROSARIO_CENTRAL'],
      [14554, 'atletico-tucuman', 'Atlético Tucumán', 'TUC', 'C_ATLETICO_TUCUMAN'],
      [14602, 'estudiantes-rio-cuarto', 'Estudiantes de Río Cuarto', 'ERC', 'ESTUDIANTES_DE_RIO_CUARTO'],
      [14687, 'gimnasia-mendoza', 'Gimnasia de Mendoza', 'GMZ', 'GIMNASIA_MENDOZA'],
      [1829, 'instituto', 'Instituto', 'IAC', 'INSTITUTO_ACC'],
      [19775, 'deportivo-riestra', 'Deportivo Riestra', 'RIE', 'DEPORTIVO_RIESTRA'],
      [2063, 'huracan', 'Huracán', 'HUR', 'HURACAN'],
      [2402, 'defensa-y-justicia', 'Defensa y Justicia', 'DYJ', 'DEFENSA_Y_JUSTICiA'],
      [2417, 'belgrano', 'Belgrano', 'BEL', 'CA_BELGRANO'],
      [25184, 'barracas-central', 'Barracas Central', 'BAC', 'CA_BARRACAS_CENTRAL'],
      [31284, 'central-cordoba', 'Central Córdoba', 'CCO', 'CA_CENTRAL_CORDOBA'],
      [333, 'lanus', 'Lanús', 'LAN', 'LANUS'], [3938, 'talleres', 'Talleres', 'TAL', 'CA_TALLERES'],
      [7097, 'union', 'Unión', 'UNI', 'CA_UNION'], [830, 'banfield', 'Banfield', 'BAN', 'CA_BANFIELD'],
      [928, 'platense', 'Platense', 'PLA', 'CA_PLATENSE'],
    ],
  },
]

/** Série B, with the title of the Wikipedia page that lists the squad. */
export const SERIE_B: [page: string, id: string, name: string, shortName: string][] = [
  ['Grêmio Novorizontino', 'novorizontino', 'Novorizontino', 'NOV'],
  ['Esporte Clube Juventude', 'juventude', 'Juventude', 'JUV'],
  ['Vila Nova Futebol Clube', 'vila-nova', 'Vila Nova', 'VIL'],
  ['Criciúma Esporte Clube', 'criciuma', 'Criciúma', 'CRI'],
  ['Fortaleza Esporte Clube', 'fortaleza', 'Fortaleza', 'FOR'],
  ['Clube de Regatas Brasil', 'crb', 'CRB', 'CRB'],
  ['Goiás Esporte Clube', 'goias', 'Goiás', 'GOI'],
  ['Atlético Clube Goianiense', 'atletico-goianiense', 'Atlético Goianiense', 'ACG'],
  ['Operário Ferroviário Esporte Clube', 'operario-ferroviario', 'Operário Ferroviário', 'OPE'],
  ['Sport Club do Recife', 'sport-recife', 'Sport Recife', 'SPT'],
  ['São Bernardo FC', 'sao-bernardo', 'São Bernardo', 'SBE'],
  ['Botafogo Futebol Clube (SP)', 'botafogo-sp', 'Botafogo-SP', 'BSP'],
  ['Athletic Club (MG)', 'athletic-mg', 'Athletic', 'ATH'],
  ['Cuiabá Esporte Clube', 'cuiaba', 'Cuiabá', 'CUI'],
  ['Clube Náutico Capibaribe', 'nautico', 'Náutico', 'NAU'],
  ['Ceará Sporting Club', 'ceara', 'Ceará', 'CEA'],
  ['Avaí FC', 'avai', 'Avaí', 'AVA'],
  ['Londrina Esporte Clube', 'londrina', 'Londrina', 'LON'],
  ['América Futebol Clube (MG)', 'america-mineiro', 'América Mineiro', 'AME'],
  ['Associação Atlética Ponte Preta', 'ponte-preta', 'Ponte Preta', 'PON'],
]
