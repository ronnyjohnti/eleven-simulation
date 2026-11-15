import type { Club, Sponsorship } from '@eleven/shared-types'
import { addCareerMonths, toCareerDateKey } from '../transfer/dates'
import { SeededRandom } from '../utils/rng'

export interface StadiumUpgradeQuote {
  cost: number
  seatsToAdd: number
  newCapacity: number
}

export interface BoardConfidenceReport {
  targetLabel: string
  targetMaxPosition: number
  confidence: number
  status: 'secure' | 'warning' | 'critical'
}

const SPONSOR_BRANDS = [
  'Banco Horizonte',
  'Energia Brasil',
  'AeroFly',
  'TechPulse',
  'SuperBetis',
  'Veloce Motors',
  'Nova Telecom',
]

export function getStadiumUpgradeQuote(club: Club, seatsToAdd = 5000): StadiumUpgradeQuote {
  const normalizedSeats = Math.max(1000, Math.round(seatsToAdd))
  const cost = normalizedSeats * 400
  return {
    cost,
    seatsToAdd: normalizedSeats,
    newCapacity: club.stadium.capacity + normalizedSeats,
  }
}

export function upgradeStadium(club: Club, seatsToAdd: number, currentDate: string): Club {
  const quote = getStadiumUpgradeQuote(club, seatsToAdd)
  if (club.finances.balance < quote.cost) {
    throw new Error('Saldo insuficiente para ampliar o estádio')
  }
  const dateKey = toCareerDateKey(currentDate)
  return {
    ...club,
    stadium: {
      ...club.stadium,
      capacity: quote.newCapacity,
    },
    finances: {
      ...club.finances,
      balance: club.finances.balance - quote.cost,
      expenses: [
        ...club.finances.expenses,
        {
          amount: quote.cost,
          category: 'infrastructure',
          description: `Ampliação do estádio (+${quote.seatsToAdd} lugares)`,
          date: dateKey,
        },
      ],
    },
  }
}

export function getYouthAcademyUpgradeCost(club: Club): number | null {
  if (club.youthAcademy.level >= 20) return null
  return (club.youthAcademy.level + 1) * 250_000
}

export function upgradeYouthAcademy(club: Club, currentDate: string): Club {
  const cost = getYouthAcademyUpgradeCost(club)
  if (cost === null) {
    throw new Error('Academia de base já está no nível máximo (20)')
  }
  if (club.finances.balance < cost) {
    throw new Error('Saldo insuficiente para evoluir a academia de base')
  }
  const dateKey = toCareerDateKey(currentDate)
  const nextLevel = club.youthAcademy.level + 1
  return {
    ...club,
    youthAcademy: {
      ...club.youthAcademy,
      level: nextLevel,
    },
    finances: {
      ...club.finances,
      balance: club.finances.balance - cost,
      expenses: [
        ...club.finances.expenses,
        {
          amount: cost,
          category: 'infrastructure',
          description: `Upgrade da Academia de Base (Nível ${nextLevel})`,
          date: dateKey,
        },
      ],
    },
  }
}

export function generateSponsorOffers(
  club: Club,
  currentDate: string,
  seed: number,
): Sponsorship[] {
  const rng = new SeededRandom(seed)
  const dateKey = toCareerDateKey(currentDate)
  const baseValue = Math.max(50_000, Math.round(club.reputation * 2500))
  const types: Array<{ type: Sponsorship['type']; mult: number; months: number }> = [
    { type: 'master', mult: 1.8, months: 12 },
    { type: 'kit', mult: 1.2, months: 12 },
    { type: 'sleeve', mult: 0.75, months: 6 },
  ]

  return types.map((entry, idx) => {
    const brand = SPONSOR_BRANDS[(Math.floor(rng.next() * SPONSOR_BRANDS.length) + idx) % SPONSOR_BRANDS.length]!
    const variance = 0.9 + rng.next() * 0.25
    return {
      type: entry.type,
      sponsorName: brand,
      value: Math.round((baseValue * entry.mult * variance) / 1000) * 1000,
      contractUntil: addCareerMonths(dateKey, entry.months),
    }
  })
}

export function signSponsorDeal(club: Club, offer: Sponsorship, currentDate: string): Club {
  const dateKey = toCareerDateKey(currentDate)
  const signingBonus = Math.round(offer.value * 0.25)
  const filteredSponsors = club.finances.sponsors.filter((s) => s.type !== offer.type)
  return {
    ...club,
    finances: {
      ...club.finances,
      balance: club.finances.balance + signingBonus,
      sponsors: [...filteredSponsors, offer],
      revenues: [
        ...club.finances.revenues,
        {
          amount: signingBonus,
          category: 'sponsorship',
          description: `Bônus de assinatura: ${offer.sponsorName} (${offer.type})`,
          date: dateKey,
        },
      ],
    },
  }
}

export function evaluateBoardConfidence(
  club: Club,
  position: number,
  totalTeams: number,
): BoardConfidenceReport {
  const safeTeams = Math.max(2, totalTeams)
  const safePos = Math.max(1, Math.min(safeTeams, position))
  let targetMaxPosition = Math.ceil(safeTeams * 0.75)
  let targetLabel = 'Evitar o rebaixamento'

  if (club.reputation >= 82) {
    targetMaxPosition = Math.min(safeTeams, 4)
    targetLabel = 'Brigar pelo título / G4'
  } else if (club.reputation >= 68) {
    targetMaxPosition = Math.ceil(safeTeams * 0.5)
    targetLabel = 'Metade superior da tabela'
  }

  const diff = targetMaxPosition - safePos
  const confidence = Math.max(15, Math.min(100, 72 + diff * 6))
  const status: BoardConfidenceReport['status'] =
    confidence >= 60 ? 'secure' : confidence >= 40 ? 'warning' : 'critical'

  return {
    targetLabel,
    targetMaxPosition,
    confidence,
    status,
  }
}
