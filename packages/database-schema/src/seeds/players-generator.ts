import type { Player, PositionCode } from '@eleven/shared-types'
import { BRAZIL_SERIE_A_CLUBS, type ClubSeed } from './brazil-serie-a'
import { BRAZIL_SERIE_B_CLUBS } from './brazil-serie-b'
import { FOREIGN_CLUBS } from './foreign-leagues'

// Seeded random number generator implementation since simulation-engine is not yet available
class SimpleSeededRandom {
  private seed: number

  constructor(seed: number) {
    this.seed = seed
  }

  next(): number {
    let t = (this.seed += 0x6d2b79f5)
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }

  nextInt(min: number, max: number): number {
    return Math.floor(this.next() * (max - min + 1)) + min
  }
}

const POSITIONS: PositionCode[] = [
  'GK',
  'CB',
  'LB',
  'RB',
  'CDM',
  'CM',
  'CAM',
  'LM',
  'RM',
  'LW',
  'RW',
  'ST',
]

const FIRST_NAMES = [
  'Lucas',
  'Pedro',
  'Gabriel',
  'Mateus',
  'João',
  'Felipe',
  'Rafael',
  'Bruno',
  'Thiago',
  'Guilherme',
  'Gustavo',
  'Marcelo',
  'Rodrigo',
  'Diego',
  'Leonardo',
  'Victor',
  'Eduardo',
  'Arthur',
  'Henrique',
  'Daniel',
  'Marcos',
  'Vinícius',
]

const LAST_NAMES = [
  'Silva',
  'Santos',
  'Oliveira',
  'Souza',
  'Rodrigues',
  'Ferreira',
  'Alves',
  'Pereira',
  'Lima',
  'Gomes',
  'Costa',
  'Ribeiro',
  'Martins',
  'Carvalho',
  'Almeida',
  'Lopes',
  'Soares',
  'Fernandes',
  'Vieira',
  'Barbosa',
  'Rocha',
]

function generateRandomPlayer(
  rng: SimpleSeededRandom,
  club: ClubSeed & { countryCode?: string },
  id: string,
  forcedPosition?: PositionCode,
): Player {
  const age = rng.nextInt(17, 35)
  const position = forcedPosition ?? POSITIONS[rng.nextInt(0, POSITIONS.length - 1)]

  // Base stat scale related to club reputation + some noise
  const reputationFactor = club.reputation / 100
  const ageFactor = age < 22 ? 0.8 : age > 31 ? 0.85 : 1.0
  const baseStat = Math.floor(85 * reputationFactor * ageFactor)

  const generateStat = (focus: boolean = false) => {
    const min = focus ? Math.max(50, baseStat - 10) : Math.max(30, baseStat - 20)
    const max = focus ? Math.min(99, baseStat + 10) : Math.min(99, baseStat)
    return rng.nextInt(min, max)
  }

  const isGK = position === 'GK'
  const firstName = FIRST_NAMES[rng.nextInt(0, FIRST_NAMES.length - 1)] ?? 'Player'
  const lastName = LAST_NAMES[rng.nextInt(0, LAST_NAMES.length - 1)] ?? 'Unknown'
  const nationality = club.countryCode === 'BRA' || !club.countryCode ? 'BR' : club.countryCode

  return {
    id,
    name: `${firstName} ${lastName}`,
    displayName: firstName,
    age,
    gender: 'male',
    nationality,
    dominantFoot: rng.next() > 0.8 ? (rng.next() > 0.5 ? 'both' : 'left') : 'right',
    positions: [{ code: position as PositionCode, familiarity: 100 }],
    attributes: {
      finishing: generateStat(
        !isGK && ['ST', 'CF', 'LW', 'RW', 'CAM'].includes(position as string),
      ),
      passing: generateStat(!isGK && ['CM', 'CAM', 'CDM', 'LM', 'RM'].includes(position as string)),
      defending: generateStat(!isGK && ['CB', 'LB', 'RB', 'CDM'].includes(position as string)),
      speed: generateStat(
        !isGK && ['LW', 'RW', 'LB', 'RB', 'LM', 'RM'].includes(position as string),
      ),
      physical: generateStat(!isGK && ['CB', 'CDM', 'ST'].includes(position as string)),
      technique: generateStat(!isGK),
      reflexes: isGK ? generateStat(true) : rng.nextInt(10, 30),
    },
    hidden: {
      consistency: rng.nextInt(30, 90),
      bigGamePerformance: rng.nextInt(20, 95),
      potential: age < 24 ? rng.nextInt(baseStat, 99) : baseStat,
    },
    morale: rng.nextInt(70, 100),
    fitness: rng.nextInt(85, 100),
    contractUntil: `202${rng.nextInt(5, 8)}-12-31T00:00:00Z`,
    salary: rng.nextInt(10000, 500000) * reputationFactor,
    value: rng.nextInt(500000, 20000000) * reputationFactor * (age < 25 ? 1.5 : 1),
    clubId: club.id,
    history: [],
  }
}

export function generatePlayersForClubs(
  clubs: Array<ClubSeed & { countryCode?: string }>,
  options: { startId?: number; seed?: number; playersPerClub?: number; idPrefix?: string } = {},
): Player[] {
  const players: Player[] = []
  const rng = new SimpleSeededRandom(options.seed ?? 12345)
  const perClub = options.playersPerClub ?? 22
  const prefix = options.idPrefix ?? 'p'
  let playerId = options.startId ?? 1

  for (const club of clubs) {
    for (let i = 0; i < perClub; i++) {
      // Ensure at least 2 goalkeepers and balanced outfield positions per club
      const forcedPos: PositionCode | undefined =
        i < 2 ? 'GK' : i < 6 ? 'CB' : i < 8 ? 'LB' : i < 10 ? 'RB' : i < 14 ? 'CM' : i < 17 ? 'LW' : i < 20 ? 'ST' : undefined
      players.push(generateRandomPlayer(rng, club, `${prefix}_${playerId++}`, forcedPos))
    }
  }

  return players
}

export function generateBrazilPlayersSeed(): Player[] {
  return generatePlayersForClubs(BRAZIL_SERIE_A_CLUBS, {
    startId: 1,
    seed: 12345,
    playersPerClub: 25,
    idPrefix: 'p',
  })
}

export const BRAZIL_SERIE_A_PLAYERS = generateBrazilPlayersSeed()
export const BRAZIL_SERIE_B_PLAYERS = generatePlayersForClubs(BRAZIL_SERIE_B_CLUBS, {
  startId: 1000,
  seed: 23456,
  playersPerClub: 22,
  idPrefix: 'pb',
})
export const FOREIGN_CLUB_PLAYERS = generatePlayersForClubs(FOREIGN_CLUBS, {
  startId: 5000,
  seed: 34567,
  playersPerClub: 20,
  idPrefix: 'pf',
})
export const ALL_SEED_PLAYERS = [
  ...BRAZIL_SERIE_A_PLAYERS,
  ...BRAZIL_SERIE_B_PLAYERS,
  ...FOREIGN_CLUB_PLAYERS,
]
