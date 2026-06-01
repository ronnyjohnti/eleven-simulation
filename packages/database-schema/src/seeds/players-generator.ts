import type { Player, PositionCode } from '@eleven/shared-types'
import { BRAZIL_SERIE_A_CLUBS } from './brazil-serie-a'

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
  'GK', 'CB', 'LB', 'RB', 'CDM', 'CM', 'CAM', 'LM', 'RM', 'LW', 'RW', 'ST'
]

const FIRST_NAMES = [
  'Lucas', 'Pedro', 'Gabriel', 'Mateus', 'João', 'Felipe', 'Rafael', 'Bruno', 
  'Thiago', 'Guilherme', 'Gustavo', 'Marcelo', 'Rodrigo', 'Diego', 'Leonardo',
  'Victor', 'Eduardo', 'Arthur', 'Henrique', 'Daniel', 'Marcos', 'Vinícius',
]

const LAST_NAMES = [
  'Silva', 'Santos', 'Oliveira', 'Souza', 'Rodrigues', 'Ferreira', 'Alves', 
  'Pereira', 'Lima', 'Gomes', 'Costa', 'Ribeiro', 'Martins', 'Carvalho', 
  'Almeida', 'Lopes', 'Soares', 'Fernandes', 'Vieira', 'Barbosa', 'Rocha',
]

function generateRandomPlayer(rng: SimpleSeededRandom, clubId: string, id: string): Player {
  const age = rng.nextInt(16, 36)
  const position = POSITIONS[rng.nextInt(0, POSITIONS.length - 1)]
  
  // Base stat scale related to club reputation + some noise
  const club = BRAZIL_SERIE_A_CLUBS.find(c => c.id === clubId)!
  const reputationFactor = club.reputation / 100
  const ageFactor = age < 22 ? 0.8 : age > 31 ? 0.85 : 1.0
  const baseStat = Math.floor(85 * reputationFactor * ageFactor)
  
  const generateStat = (focus: boolean = false) => {
    const min = focus ? Math.max(50, baseStat - 10) : Math.max(30, baseStat - 20)
    const max = focus ? Math.min(99, baseStat + 10) : Math.min(99, baseStat)
    return rng.nextInt(min, max)
  }

  const isGK = position === 'GK'

  return {
    id,
    name: `${FIRST_NAMES[rng.nextInt(0, FIRST_NAMES.length - 1)]} ${LAST_NAMES[rng.nextInt(0, LAST_NAMES.length - 1)]}`,
    age,
    gender: 'male',
    nationality: 'BR',
    dominantFoot: rng.next() > 0.8 ? (rng.next() > 0.5 ? 'both' : 'left') : 'right',
    positions: [{ code: position as PositionCode, familiarity: 100 }],
    attributes: {
      finishing: generateStat(!isGK && ['ST', 'CF', 'LW', 'RW', 'CAM'].includes(position as string)),
      passing: generateStat(!isGK && ['CM', 'CAM', 'CDM', 'LM', 'RM'].includes(position as string)),
      defending: generateStat(!isGK && ['CB', 'LB', 'RB', 'CDM'].includes(position as string)),
      speed: generateStat(!isGK && ['LW', 'RW', 'LB', 'RB', 'LM', 'RM'].includes(position as string)),
      physical: generateStat(!isGK && ['CB', 'CDM', 'ST'].includes(position as string)),
      technique: generateStat(!isGK),
      reflexes: isGK ? generateStat(true) : rng.nextInt(10, 30),
    },
    hidden: {
      consistency: rng.nextInt(30, 90),
      bigGamePerformance: rng.nextInt(20, 95),
      potential: age < 24 ? rng.nextInt(baseStat, 99) : baseStat
    },
    morale: rng.nextInt(70, 100),
    fitness: rng.nextInt(85, 100),
    contractUntil: `202${rng.nextInt(5, 8)}-12-31T00:00:00Z`,
    salary: rng.nextInt(10000, 500000) * reputationFactor,
    value: rng.nextInt(500000, 20000000) * reputationFactor * (age < 25 ? 1.5 : 1),
    clubId,
    history: []
  }
}

export function generateBrazilPlayersSeed(): Player[] {
  const players: Player[] = []
  // Use a fixed seed for reproducible data
  const rng = new SimpleSeededRandom(12345)

  let playerId = 1
  for (const club of BRAZIL_SERIE_A_CLUBS) {
    // Generate 25 players per club
    for (let i = 0; i < 25; i++) {
      players.push(generateRandomPlayer(rng, club.id, `p_${playerId++}`))
    }
  }

  return players
}

export const BRAZIL_SERIE_A_PLAYERS = generateBrazilPlayersSeed()
