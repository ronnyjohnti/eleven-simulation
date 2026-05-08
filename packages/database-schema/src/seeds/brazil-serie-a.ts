export interface ClubSeed {
  id: string
  name: string
  shortName: string
  gender: 'male'
  reputation: number
  aiProfile: {
    type: 'seller' | 'buyer' | 'developer' | 'opportunist'
    spendingAggression: number
    youthFocus: number
    tacticalPreference: string
  }
}

export const BRAZIL_SERIE_A_CLUBS: ClubSeed[] = [
  {
    id: 'flamengo',
    name: 'Clube de Regatas do Flamengo',
    shortName: 'FLA',
    gender: 'male',
    reputation: 95,
    aiProfile: { type: 'buyer', spendingAggression: 85, youthFocus: 40, tacticalPreference: 'offensive' },
  },
  {
    id: 'palmeiras',
    name: 'Sociedade Esportiva Palmeiras',
    shortName: 'PAL',
    gender: 'male',
    reputation: 93,
    aiProfile: { type: 'buyer', spendingAggression: 80, youthFocus: 50, tacticalPreference: 'balanced' },
  },
  {
    id: 'corinthians',
    name: 'Sport Club Corinthians Paulista',
    shortName: 'COR',
    gender: 'male',
    reputation: 90,
    aiProfile: { type: 'opportunist', spendingAggression: 60, youthFocus: 55, tacticalPreference: 'defensive' },
  },
  {
    id: 'atletico-mg',
    name: 'Clube Atlético Mineiro',
    shortName: 'CAM',
    gender: 'male',
    reputation: 88,
    aiProfile: { type: 'buyer', spendingAggression: 75, youthFocus: 45, tacticalPreference: 'offensive' },
  },
  {
    id: 'sao-paulo',
    name: 'São Paulo Futebol Clube',
    shortName: 'SAO',
    gender: 'male',
    reputation: 88,
    aiProfile: { type: 'developer', spendingAggression: 55, youthFocus: 70, tacticalPreference: 'balanced' },
  },
  {
    id: 'fluminense',
    name: 'Fluminense Football Club',
    shortName: 'FLU',
    gender: 'male',
    reputation: 85,
    aiProfile: { type: 'developer', spendingAggression: 50, youthFocus: 75, tacticalPreference: 'possession' },
  },
  {
    id: 'gremio',
    name: 'Grêmio Foot-Ball Porto Alegrense',
    shortName: 'GRE',
    gender: 'male',
    reputation: 85,
    aiProfile: { type: 'developer', spendingAggression: 50, youthFocus: 80, tacticalPreference: 'balanced' },
  },
  {
    id: 'internacional',
    name: 'Sport Club Internacional',
    shortName: 'INT',
    gender: 'male',
    reputation: 84,
    aiProfile: { type: 'opportunist', spendingAggression: 60, youthFocus: 60, tacticalPreference: 'defensive' },
  },
  {
    id: 'santos',
    name: 'Santos Futebol Clube',
    shortName: 'SAN',
    gender: 'male',
    reputation: 82,
    aiProfile: { type: 'developer', spendingAggression: 45, youthFocus: 85, tacticalPreference: 'offensive' },
  },
  {
    id: 'botafogo',
    name: 'Botafogo de Futebol e Regatas',
    shortName: 'BOT',
    gender: 'male',
    reputation: 80,
    aiProfile: { type: 'seller', spendingAggression: 40, youthFocus: 55, tacticalPreference: 'balanced' },
  },
  {
    id: 'cruzeiro',
    name: 'Cruzeiro Esporte Clube',
    shortName: 'CRU',
    gender: 'male',
    reputation: 80,
    aiProfile: { type: 'opportunist', spendingAggression: 55, youthFocus: 50, tacticalPreference: 'possession' },
  },
  {
    id: 'vasco',
    name: 'Club de Regatas Vasco da Gama',
    shortName: 'VAS',
    gender: 'male',
    reputation: 78,
    aiProfile: { type: 'seller', spendingAggression: 35, youthFocus: 60, tacticalPreference: 'defensive' },
  },
  {
    id: 'fortaleza',
    name: 'Fortaleza Esporte Clube',
    shortName: 'FOR',
    gender: 'male',
    reputation: 72,
    aiProfile: { type: 'opportunist', spendingAggression: 50, youthFocus: 55, tacticalPreference: 'balanced' },
  },
  {
    id: 'bahia',
    name: 'Esporte Clube Bahia',
    shortName: 'BAH',
    gender: 'male',
    reputation: 70,
    aiProfile: { type: 'seller', spendingAggression: 40, youthFocus: 60, tacticalPreference: 'offensive' },
  },
  {
    id: 'atletico-go',
    name: 'Atlético Clube Goianiense',
    shortName: 'ACG',
    gender: 'male',
    reputation: 65,
    aiProfile: { type: 'seller', spendingAggression: 30, youthFocus: 50, tacticalPreference: 'balanced' },
  },
  {
    id: 'athletico-pr',
    name: 'Club Athletico Paranaense',
    shortName: 'CAP',
    gender: 'male',
    reputation: 74,
    aiProfile: { type: 'developer', spendingAggression: 55, youthFocus: 70, tacticalPreference: 'possession' },
  },
  {
    id: 'bragantino',
    name: 'Red Bull Bragantino',
    shortName: 'RBB',
    gender: 'male',
    reputation: 70,
    aiProfile: { type: 'developer', spendingAggression: 65, youthFocus: 75, tacticalPreference: 'offensive' },
  },
  {
    id: 'goias',
    name: 'Goiás Esporte Clube',
    shortName: 'GOI',
    gender: 'male',
    reputation: 62,
    aiProfile: { type: 'seller', spendingAggression: 25, youthFocus: 45, tacticalPreference: 'defensive' },
  },
  {
    id: 'coritiba',
    name: 'Coritiba Foot Ball Club',
    shortName: 'CFC',
    gender: 'male',
    reputation: 63,
    aiProfile: { type: 'seller', spendingAggression: 25, youthFocus: 50, tacticalPreference: 'balanced' },
  },
  {
    id: 'america-mg',
    name: 'América Futebol Clube (MG)',
    shortName: 'AME',
    gender: 'male',
    reputation: 62,
    aiProfile: { type: 'seller', spendingAggression: 20, youthFocus: 55, tacticalPreference: 'balanced' },
  },
]
