import type { Player, PositionCode } from '@eleven/shared-types'
import { SeededRandom } from '../utils/rng'

// STUB: deterministic youth intake for build-health.

const POSITIONS: PositionCode[] = ['GK', 'CB', 'LB', 'RB', 'CDM', 'CM', 'CAM', 'LW', 'RW', 'ST']

const FIRST = [
  'Lucas',
  'Pedro',
  'Gabriel',
  'Mateus',
  'João',
  'Felipe',
  'Rafael',
  'Bruno',
  'Thiago',
  'Enzo',
]
const LAST = [
  'Silva',
  'Santos',
  'Oliveira',
  'Souza',
  'Lima',
  'Costa',
  'Pereira',
  'Almeida',
  'Ribeiro',
  'Carvalho',
]

function youthPlayer(clubId: string, seed: number, index: number): Player {
  const rng = new SeededRandom(seed + index * 1000)
  const age = rng.nextInt(15, 17)
  const pos = POSITIONS[rng.nextInt(0, POSITIONS.length - 1)] ?? 'CM'
  const base = 45 + Math.floor(rng.next() * 20) + Math.floor(rng.next() * 10) // 45-75
  const gen = (focus: boolean): number => {
    const min = focus ? Math.max(40, base - 5) : Math.max(30, base - 15)
    const max = focus ? Math.min(85, base + 10) : Math.min(80, base + 5)
    return rng.nextInt(min, max)
  }
  const name = `${FIRST[rng.nextInt(0, FIRST.length - 1)]} ${LAST[rng.nextInt(0, LAST.length - 1)]}`
  const id = `youth_${clubId}_${seed}_${index}`

  return {
    id,
    name: name ?? 'Youth Player',
    displayName: name.split(' ')[0] ?? 'Youth Player',
    age,
    gender: 'male',
    nationality: 'BR',
    dominantFoot: rng.next() > 0.7 ? 'left' : 'right',
    positions: [{ code: pos, familiarity: 80 }],
    attributes: {
      finishing: gen(pos === 'ST'),
      passing: gen(pos === 'CM' || pos === 'CAM'),
      defending: gen(pos === 'CB'),
      speed: gen(pos === 'LW' || pos === 'RW'),
      physical: gen(false),
      technique: gen(true),
      reflexes: pos === 'GK' ? gen(true) : rng.nextInt(10, 40),
    },
    hidden: {
      consistency: rng.nextInt(30, 80),
      bigGamePerformance: rng.nextInt(20, 80),
      potential: rng.nextInt(base, 90),
    },
    morale: 80,
    fitness: 95,
    contractUntil: `2028-12-31T00:00:00.000Z`,
    salary: rng.nextInt(2000, 15000),
    value: rng.nextInt(50000, 500000),
    clubId,
    history: [],
  }
}

/**
 * Generate 3-5 youth players for a club. Deterministic via seed + academy level.
 */
export function generateYouthIntake(clubId: string, academyLevel: number, seed: number): Player[] {
  const rng = new SeededRandom(seed)
  const count = rng.nextInt(3, 5)
  // academyLevel slightly influences count/quality; stub keeps count deterministic
  void academyLevel
  const out: Player[] = []
  for (let i = 0; i < count; i++) {
    out.push(youthPlayer(clubId, seed, i))
  }
  return out
}
