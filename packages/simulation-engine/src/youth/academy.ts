import type { Player, PositionCode } from '@eleven/shared-types'
import { temperedPotential } from '../training/potential'
import { SeededRandom } from '../utils/rng'
import { getYouthOrigin } from './names'
import { withMarketValue } from '../transfer/valuation'

const POSITIONS: PositionCode[] = ['GK', 'CB', 'LB', 'RB', 'CDM', 'CM', 'CAM', 'LW', 'RW', 'ST']

/** Level whose players are as good as every academy produced before levels counted. */
const REFERENCE_LEVEL = 10

export interface YouthAcademyQuality {
  /** Points added to the attributes of each player, negative below the reference level. */
  attributeBonus: number
  maxPotential: number
}

/** Each level is worth one point in the attributes and in the best potential. */
export function getYouthAcademyQuality(academyLevel: number): YouthAcademyQuality {
  const attributeBonus = Math.round(academyLevel) - REFERENCE_LEVEL
  return { attributeBonus, maxPotential: 90 + attributeBonus }
}

export interface YouthOptions {
  countryCode?: string | undefined
  /** Any position when absent. */
  position?: PositionCode | undefined
}

export function createYouthPlayer(
  clubId: string,
  seed: number,
  index: number,
  { attributeBonus, maxPotential }: YouthAcademyQuality,
  { countryCode, position }: YouthOptions = {},
): Player {
  const rng = new SeededRandom(seed + index * 1000)
  const age = rng.nextInt(15, 17)
  const anyPosition = POSITIONS[rng.nextInt(0, POSITIONS.length - 1)] ?? 'CM'
  const pos = position ?? anyPosition
  const talent = 34 + Math.floor(rng.next() * 20) + Math.floor(rng.next() * 10) // 34-62
  const base = talent + attributeBonus
  const gen = (focus: boolean): number => {
    const min = focus ? Math.max(30, base - 5) : Math.max(20, base - 15)
    const max = focus ? Math.min(85, base + 10) : Math.min(80, base + 5)
    return rng.nextInt(min, max)
  }
  const { nationality, names } = getYouthOrigin(countryCode)
  const pick = (list: string[]) => list[rng.nextInt(0, list.length - 1)]
  const name = `${pick(names.first)} ${pick(names.last)}`
  const id = `youth_${clubId}_${seed}_${index}`

  return withMarketValue({
    id,
    name: name ?? 'Youth Player',
    displayName: name.split(' ')[0] ?? 'Youth Player',
    age,
    gender: 'male',
    nationality,
    dominantFoot: rng.next() > 0.7 ? 'left' : 'right',
    positions: [{ code: pos, familiarity: 100 }],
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
      // Few get near the best the academy can produce
      potential: Math.round(
        temperedPotential(
          base,
          base + Math.floor(Math.max(0, maxPotential - base + 1) * rng.next() ** 3),
        ),
      ),
    },
    morale: 80,
    fitness: 95,
    contractUntil: `2028-12-31T00:00:00.000Z`,
    salary: rng.nextInt(2000, 15000),
    value: 0,
    clubId,
    history: [],
  })
}

/** Reveals 3 to 5 young players; the higher the academy level, the better they are. */
export function generateYouthIntake(
  clubId: string,
  academyLevel: number,
  seed: number,
  countryCode?: string,
): Player[] {
  const rng = new SeededRandom(seed)
  const count = rng.nextInt(3, 5)
  const quality = getYouthAcademyQuality(academyLevel)
  const out: Player[] = []
  for (let i = 0; i < count; i++) {
    out.push(createYouthPlayer(clubId, seed, i, quality, { countryCode }))
  }
  return out
}
