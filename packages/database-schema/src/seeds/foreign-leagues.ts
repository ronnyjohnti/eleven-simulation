import type { ClubSeed } from './brazil-serie-a'

export interface ForeignClubSeed extends ClubSeed {
  countryCode: string
  leagueId: string
  stadiumName?: string
}

export const FOREIGN_LEAGUES_META = [
  { id: 'eng-premier-league', name: 'Premier League (Inglaterra)', country: 'ENG', tier: 1 },
  { id: 'esp-la-liga', name: 'La Liga (Espanha)', country: 'ESP', tier: 1 },
  { id: 'ita-serie-a', name: 'Serie A (Itália)', country: 'ITA', tier: 1 },
  { id: 'ger-bundesliga', name: 'Bundesliga (Alemanha)', country: 'GER', tier: 1 },
  { id: 'fra-ligue-1', name: 'Ligue 1 (França)', country: 'FRA', tier: 1 },
  { id: 'arg-primera', name: 'Liga Profesional (Argentina)', country: 'ARG', tier: 1 },
] as const

export const FOREIGN_CLUBS: ForeignClubSeed[] = [
  // England - Premier League
  { id: 'man-city', name: 'Manchester City FC', shortName: 'MCI', countryCode: 'ENG', leagueId: 'eng-premier-league', stadiumName: 'Etihad Stadium', gender: 'male', reputation: 98, aiProfile: { type: 'buyer', spendingAggression: 95, youthFocus: 50, tacticalPreference: 'possession' } },
  { id: 'arsenal', name: 'Arsenal FC', shortName: 'ARS', countryCode: 'ENG', leagueId: 'eng-premier-league', stadiumName: 'Emirates Stadium', gender: 'male', reputation: 94, aiProfile: { type: 'buyer', spendingAggression: 85, youthFocus: 65, tacticalPreference: 'possession' } },
  { id: 'liverpool', name: 'Liverpool FC', shortName: 'LIV', countryCode: 'ENG', leagueId: 'eng-premier-league', stadiumName: 'Anfield', gender: 'male', reputation: 95, aiProfile: { type: 'buyer', spendingAggression: 80, youthFocus: 60, tacticalPreference: 'offensive' } },
  { id: 'chelsea', name: 'Chelsea FC', shortName: 'CHE', countryCode: 'ENG', leagueId: 'eng-premier-league', stadiumName: 'Stamford Bridge', gender: 'male', reputation: 91, aiProfile: { type: 'buyer', spendingAggression: 90, youthFocus: 70, tacticalPreference: 'balanced' } },
  { id: 'man-utd', name: 'Manchester United FC', shortName: 'MUN', countryCode: 'ENG', leagueId: 'eng-premier-league', stadiumName: 'Old Trafford', gender: 'male', reputation: 92, aiProfile: { type: 'buyer', spendingAggression: 85, youthFocus: 55, tacticalPreference: 'balanced' } },
  { id: 'tottenham', name: 'Tottenham Hotspur FC', shortName: 'TOT', countryCode: 'ENG', leagueId: 'eng-premier-league', stadiumName: 'Tottenham Hotspur Stadium', gender: 'male', reputation: 88, aiProfile: { type: 'opportunist', spendingAggression: 70, youthFocus: 60, tacticalPreference: 'offensive' } },
  { id: 'newcastle', name: 'Newcastle United FC', shortName: 'NEW', countryCode: 'ENG', leagueId: 'eng-premier-league', stadiumName: "St James' Park", gender: 'male', reputation: 86, aiProfile: { type: 'buyer', spendingAggression: 80, youthFocus: 50, tacticalPreference: 'balanced' } },
  { id: 'aston-villa', name: 'Aston Villa FC', shortName: 'AVL', countryCode: 'ENG', leagueId: 'eng-premier-league', stadiumName: 'Villa Park', gender: 'male', reputation: 85, aiProfile: { type: 'opportunist', spendingAggression: 70, youthFocus: 60, tacticalPreference: 'balanced' } },

  // Spain - La Liga
  { id: 'real-madrid', name: 'Real Madrid CF', shortName: 'RMA', countryCode: 'ESP', leagueId: 'esp-la-liga', stadiumName: 'Santiago Bernabéu', gender: 'male', reputation: 99, aiProfile: { type: 'buyer', spendingAggression: 95, youthFocus: 55, tacticalPreference: 'offensive' } },
  { id: 'barcelona', name: 'FC Barcelona', shortName: 'BAR', countryCode: 'ESP', leagueId: 'esp-la-liga', stadiumName: 'Camp Nou', gender: 'male', reputation: 97, aiProfile: { type: 'developer', spendingAggression: 80, youthFocus: 85, tacticalPreference: 'possession' } },
  { id: 'atletico-madrid', name: 'Atlético de Madrid', shortName: 'ATM', countryCode: 'ESP', leagueId: 'esp-la-liga', stadiumName: 'Cívitas Metropolitano', gender: 'male', reputation: 92, aiProfile: { type: 'buyer', spendingAggression: 75, youthFocus: 50, tacticalPreference: 'defensive' } },
  { id: 'athletic-bilbao', name: 'Athletic Club', shortName: 'ATH', countryCode: 'ESP', leagueId: 'esp-la-liga', stadiumName: 'San Mamés', gender: 'male', reputation: 84, aiProfile: { type: 'developer', spendingAggression: 40, youthFocus: 90, tacticalPreference: 'balanced' } },
  { id: 'real-sociedad', name: 'Real Sociedad', shortName: 'RSO', countryCode: 'ESP', leagueId: 'esp-la-liga', stadiumName: 'Reale Arena', gender: 'male', reputation: 83, aiProfile: { type: 'developer', spendingAggression: 50, youthFocus: 80, tacticalPreference: 'possession' } },
  { id: 'villarreal', name: 'Villarreal CF', shortName: 'VIL', countryCode: 'ESP', leagueId: 'esp-la-liga', stadiumName: 'Estadio de la Cerámica', gender: 'male', reputation: 82, aiProfile: { type: 'seller', spendingAggression: 55, youthFocus: 70, tacticalPreference: 'possession' } },
  { id: 'sevilla', name: 'Sevilla FC', shortName: 'SEV', countryCode: 'ESP', leagueId: 'esp-la-liga', stadiumName: 'Ramón Sánchez-Pizjuán', gender: 'male', reputation: 83, aiProfile: { type: 'seller', spendingAggression: 55, youthFocus: 60, tacticalPreference: 'balanced' } },
  { id: 'real-betis', name: 'Real Betis Balompié', shortName: 'BET', countryCode: 'ESP', leagueId: 'esp-la-liga', stadiumName: 'Benito Villamarín', gender: 'male', reputation: 81, aiProfile: { type: 'opportunist', spendingAggression: 50, youthFocus: 65, tacticalPreference: 'offensive' } },

  // Italy - Serie A
  { id: 'inter', name: 'FC Internazionale Milano', shortName: 'INT', countryCode: 'ITA', leagueId: 'ita-serie-a', stadiumName: 'San Siro', gender: 'male', reputation: 94, aiProfile: { type: 'buyer', spendingAggression: 80, youthFocus: 50, tacticalPreference: 'balanced' } },
  { id: 'milan', name: 'AC Milan', shortName: 'MIL', countryCode: 'ITA', leagueId: 'ita-serie-a', stadiumName: 'San Siro', gender: 'male', reputation: 92, aiProfile: { type: 'buyer', spendingAggression: 75, youthFocus: 60, tacticalPreference: 'offensive' } },
  { id: 'juventus', name: 'Juventus FC', shortName: 'JUV', countryCode: 'ITA', leagueId: 'ita-serie-a', stadiumName: 'Allianz Stadium', gender: 'male', reputation: 93, aiProfile: { type: 'buyer', spendingAggression: 85, youthFocus: 55, tacticalPreference: 'defensive' } },
  { id: 'napoli', name: 'SSC Napoli', shortName: 'NAP', countryCode: 'ITA', leagueId: 'ita-serie-a', stadiumName: 'Diego Armando Maradona', gender: 'male', reputation: 89, aiProfile: { type: 'opportunist', spendingAggression: 70, youthFocus: 55, tacticalPreference: 'offensive' } },
  { id: 'roma', name: 'AS Roma', shortName: 'ROM', countryCode: 'ITA', leagueId: 'ita-serie-a', stadiumName: 'Stadio Olimpico', gender: 'male', reputation: 86, aiProfile: { type: 'opportunist', spendingAggression: 65, youthFocus: 60, tacticalPreference: 'balanced' } },
  { id: 'atalanta', name: 'Atalanta BC', shortName: 'ATA', countryCode: 'ITA', leagueId: 'ita-serie-a', stadiumName: 'Gewiss Stadium', gender: 'male', reputation: 86, aiProfile: { type: 'developer', spendingAggression: 60, youthFocus: 80, tacticalPreference: 'offensive' } },
  { id: 'lazio', name: 'SS Lazio', shortName: 'LAZ', countryCode: 'ITA', leagueId: 'ita-serie-a', stadiumName: 'Stadio Olimpico', gender: 'male', reputation: 84, aiProfile: { type: 'opportunist', spendingAggression: 55, youthFocus: 55, tacticalPreference: 'balanced' } },
  { id: 'fiorentina', name: 'ACF Fiorentina', shortName: 'FIO', countryCode: 'ITA', leagueId: 'ita-serie-a', stadiumName: 'Artemio Franchi', gender: 'male', reputation: 81, aiProfile: { type: 'seller', spendingAggression: 50, youthFocus: 65, tacticalPreference: 'possession' } },

  // Germany - Bundesliga
  { id: 'bayern', name: 'FC Bayern München', shortName: 'BAY', countryCode: 'GER', leagueId: 'ger-bundesliga', stadiumName: 'Allianz Arena', gender: 'male', reputation: 97, aiProfile: { type: 'buyer', spendingAggression: 90, youthFocus: 60, tacticalPreference: 'offensive' } },
  { id: 'dortmund', name: 'Borussia Dortmund', shortName: 'BVB', countryCode: 'GER', leagueId: 'ger-bundesliga', stadiumName: 'Signal Iduna Park', gender: 'male', reputation: 91, aiProfile: { type: 'developer', spendingAggression: 70, youthFocus: 90, tacticalPreference: 'offensive' } },
  { id: 'leverkusen', name: 'Bayer 04 Leverkusen', shortName: 'B04', countryCode: 'GER', leagueId: 'ger-bundesliga', stadiumName: 'BayArena', gender: 'male', reputation: 90, aiProfile: { type: 'developer', spendingAggression: 75, youthFocus: 75, tacticalPreference: 'possession' } },
  { id: 'rb-leipzig', name: 'RB Leipzig', shortName: 'RBL', countryCode: 'GER', leagueId: 'ger-bundesliga', stadiumName: 'Red Bull Arena', gender: 'male', reputation: 88, aiProfile: { type: 'developer', spendingAggression: 75, youthFocus: 85, tacticalPreference: 'offensive' } },
  { id: 'stuttgart', name: 'VfB Stuttgart', shortName: 'VFB', countryCode: 'GER', leagueId: 'ger-bundesliga', stadiumName: 'MHPArena', gender: 'male', reputation: 82, aiProfile: { type: 'developer', spendingAggression: 55, youthFocus: 75, tacticalPreference: 'balanced' } },
  { id: 'frankfurt', name: 'Eintracht Frankfurt', shortName: 'SGE', countryCode: 'GER', leagueId: 'ger-bundesliga', stadiumName: 'Deutsche Bank Park', gender: 'male', reputation: 83, aiProfile: { type: 'seller', spendingAggression: 55, youthFocus: 70, tacticalPreference: 'offensive' } },

  // France - Ligue 1
  { id: 'psg', name: 'Paris Saint-Germain FC', shortName: 'PSG', countryCode: 'FRA', leagueId: 'fra-ligue-1', stadiumName: 'Parc des Princes', gender: 'male', reputation: 96, aiProfile: { type: 'buyer', spendingAggression: 95, youthFocus: 55, tacticalPreference: 'possession' } },
  { id: 'marseille', name: 'Olympique de Marseille', shortName: 'OM', countryCode: 'FRA', leagueId: 'fra-ligue-1', stadiumName: 'Orange Vélodrome', gender: 'male', reputation: 86, aiProfile: { type: 'buyer', spendingAggression: 70, youthFocus: 55, tacticalPreference: 'offensive' } },
  { id: 'monaco', name: 'AS Monaco FC', shortName: 'ASM', countryCode: 'FRA', leagueId: 'fra-ligue-1', stadiumName: 'Stade Louis-II', gender: 'male', reputation: 85, aiProfile: { type: 'developer', spendingAggression: 65, youthFocus: 85, tacticalPreference: 'offensive' } },
  { id: 'lyon', name: 'Olympique Lyonnais', shortName: 'OL', countryCode: 'FRA', leagueId: 'fra-ligue-1', stadiumName: 'Groupama Stadium', gender: 'male', reputation: 84, aiProfile: { type: 'developer', spendingAggression: 60, youthFocus: 80, tacticalPreference: 'possession' } },
  { id: 'lille', name: 'LOSC Lille', shortName: 'LIL', countryCode: 'FRA', leagueId: 'fra-ligue-1', stadiumName: 'Stade Pierre-Mauroy', gender: 'male', reputation: 83, aiProfile: { type: 'seller', spendingAggression: 50, youthFocus: 80, tacticalPreference: 'balanced' } },
  { id: 'nice', name: 'OGC Nice', shortName: 'NIC', countryCode: 'FRA', leagueId: 'fra-ligue-1', stadiumName: 'Allianz Riviera', gender: 'male', reputation: 80, aiProfile: { type: 'developer', spendingAggression: 55, youthFocus: 70, tacticalPreference: 'defensive' } },

  // Argentina - Liga Profesional
  { id: 'river-plate', name: 'CA River Plate', shortName: 'RIV', countryCode: 'ARG', leagueId: 'arg-primera', stadiumName: 'Mâs Monumental', gender: 'male', reputation: 88, aiProfile: { type: 'developer', spendingAggression: 65, youthFocus: 80, tacticalPreference: 'offensive' } },
  { id: 'boca-juniors', name: 'CA Boca Juniors', shortName: 'BOC', countryCode: 'ARG', leagueId: 'arg-primera', stadiumName: 'La Bombonera', gender: 'male', reputation: 88, aiProfile: { type: 'buyer', spendingAggression: 70, youthFocus: 70, tacticalPreference: 'balanced' } },
  { id: 'racing', name: 'Racing Club', shortName: 'RAC', countryCode: 'ARG', leagueId: 'arg-primera', stadiumName: 'El Cilindro', gender: 'male', reputation: 81, aiProfile: { type: 'opportunist', spendingAggression: 55, youthFocus: 65, tacticalPreference: 'offensive' } },
  { id: 'independiente', name: 'CA Independiente', shortName: 'IND', countryCode: 'ARG', leagueId: 'arg-primera', stadiumName: 'Libertadores de América', gender: 'male', reputation: 79, aiProfile: { type: 'seller', spendingAggression: 40, youthFocus: 70, tacticalPreference: 'balanced' } },
  { id: 'san-lorenzo', name: 'CA San Lorenzo', shortName: 'SLO', countryCode: 'ARG', leagueId: 'arg-primera', stadiumName: 'Nuevo Gasómetro', gender: 'male', reputation: 77, aiProfile: { type: 'seller', spendingAggression: 35, youthFocus: 70, tacticalPreference: 'defensive' } },
  { id: 'estudiantes', name: 'Estudiantes de La Plata', shortName: 'EST', countryCode: 'ARG', leagueId: 'arg-primera', stadiumName: 'UNO', gender: 'male', reputation: 78, aiProfile: { type: 'developer', spendingAggression: 45, youthFocus: 70, tacticalPreference: 'balanced' } },
]
