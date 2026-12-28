import type { Club, Company, LocalizedText, Sponsorship } from '@eleven/shared-types'
import { MAX_FACILITY_LEVEL } from '../constants'
import { getTrainingCenterLevel } from '../training/development'
import { addCareerMonths, toCareerDateKey } from '../transfer/dates'
import { ownsMainStadium } from './venues'
import { SeededRandom } from '../utils/rng'
import { LocalizedError, localized } from '../utils/localized'

export interface StadiumUpgradeQuote {
  cost: number
  seatsToAdd: number
  newCapacity: number
}

export interface BoardConfidenceReport {
  target: LocalizedText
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

const COST_PER_SEAT = 1500

export function getStadiumUpgradeQuote(club: Club, seatsToAdd = 5000): StadiumUpgradeQuote {
  const normalizedSeats = Math.max(1000, Math.round(seatsToAdd))
  const cost = normalizedSeats * COST_PER_SEAT
  return {
    cost,
    seatsToAdd: normalizedSeats,
    newCapacity: club.stadium.capacity + normalizedSeats,
  }
}

export function upgradeStadium(club: Club, seatsToAdd: number, currentDate: string): Club {
  const quote = getStadiumUpgradeQuote(club, seatsToAdd)
  if (club.finances.balance < quote.cost) {
    throw new LocalizedError(localized('errors.stadiumBalance'))
  }
  if (!ownsMainStadium(club)) {
    throw new LocalizedError(localized('errors.stadiumNotOwned'))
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
          text: localized('finances.entries.stadium', { seats: quote.seatsToAdd }),
          date: dateKey,
        },
      ],
    },
  }
}

/** Takes the cost from the balance and writes it in the books of the club. */
function payForFacility(club: Club, cost: number, text: LocalizedText, currentDate: string): Club {
  return {
    ...club,
    finances: {
      ...club.finances,
      balance: club.finances.balance - cost,
      expenses: [
        ...club.finances.expenses,
        { amount: cost, category: 'infrastructure', text, date: toCareerDateKey(currentDate) },
      ],
    },
  }
}

export function getYouthAcademyUpgradeCost(club: Club): number | null {
  if (club.youthAcademy.level >= MAX_FACILITY_LEVEL) return null
  return (club.youthAcademy.level + 1) * 250_000
}

export function upgradeYouthAcademy(club: Club, currentDate: string): Club {
  const cost = getYouthAcademyUpgradeCost(club)
  if (cost === null) {
    throw new LocalizedError(localized('errors.academyMaxLevel', { level: MAX_FACILITY_LEVEL }))
  }
  if (club.finances.balance < cost) {
    throw new LocalizedError(localized('errors.academyBalance'))
  }
  const level = club.youthAcademy.level + 1
  const text = localized('finances.entries.academy', { level })
  return {
    ...payForFacility(club, cost, text, currentDate),
    youthAcademy: { ...club.youthAcademy, level },
  }
}

export function getTrainingCenterUpgradeCost(club: Club): number | null {
  const level = getTrainingCenterLevel(club)
  return level >= MAX_FACILITY_LEVEL ? null : (level + 1) * 300_000
}

export function upgradeTrainingCenter(club: Club, currentDate: string): Club {
  const cost = getTrainingCenterUpgradeCost(club)
  if (cost === null) {
    throw new LocalizedError(
      localized('errors.trainingCenterMaxLevel', { level: MAX_FACILITY_LEVEL }),
    )
  }
  if (club.finances.balance < cost) {
    throw new LocalizedError(localized('errors.trainingCenterBalance'))
  }
  const level = getTrainingCenterLevel(club) + 1
  const text = localized('finances.entries.trainingCenter', { level })
  return { ...payForFacility(club, cost, text, currentDate), trainingCenter: { level } }
}

/** Yearly value of a shirt deal of the biggest clubs; it falls fast with the reputation. */
const TOP_MASTER_VALUE = 50_000_000
const TOP_REPUTATION = 95
const SPONSOR_REPUTATION_WEIGHT = 8
const SIGNING_BONUS_SHARE = 0.1

const SPONSOR_SLOTS: Array<{ type: Sponsorship['type']; share: number; months: number }> = [
  { type: 'master', share: 1, months: 12 },
  { type: 'kit', share: 0.5, months: 12 },
  { type: 'sleeve', share: 0.2, months: 6 },
]

/** Part of a shirt deal that each place is worth, also the ones that nobody offers by itself. */
const SPONSOR_SHARES: Record<Sponsorship['type'], number> = {
  master: 1,
  kit: 0.5,
  sleeve: 0.2,
  back: 0.25,
  naming_rights: 0.5,
  regional: 0.05,
}

/** What a club of this size gets in a year for a place, in euros. */
export const fairSponsorValue = (club: Club, type: Sponsorship['type']) =>
  roundToThousands(sponsorMarketValue(club, SPONSOR_SHARES[type]))

function sponsorMarketValue(club: Club, share: number): number {
  const size = (club.reputation / TOP_REPUTATION) ** SPONSOR_REPUTATION_WEIGHT
  return TOP_MASTER_VALUE * size * share
}

/** Deals signed when sponsors paid far less than a club of this size is worth get a fair value. */
export function withFairSponsorValues(club: Club): Club {
  const sponsors = club.finances.sponsors.map((sponsor) => {
    const slot = SPONSOR_SLOTS.find((item) => item.type === sponsor.type)
    const fair = slot ? sponsorMarketValue(club, slot.share) : 0
    return sponsor.value < fair / 5 ? { ...sponsor, value: roundToThousands(fair) } : sponsor
  })
  return sponsors.some((sponsor, index) => sponsor !== club.finances.sponsors[index])
    ? { ...club, finances: { ...club.finances, sponsors } }
    : club
}

const roundToThousands = (value: number) => Math.round(value / 1000) * 1000

/** Brands of the country of the club or of the whole world, or the ones of the game. */
function brandsFor(club: Club, slot: Sponsorship['type'], companies: Company[]): string[] {
  const type = slot === 'kit' ? 'supplier' : 'brand'
  const names = companies
    .filter(
      (company) =>
        company.type === type &&
        (!company.countryCode || company.countryCode === club.countryCode),
    )
    .map(({ name }) => name)
  return names.length > 0 ? names : SPONSOR_BRANDS
}

export function generateSponsorOffers(
  club: Club,
  currentDate: string,
  seed: number,
  companies: Company[] = [],
): Sponsorship[] {
  const rng = new SeededRandom(seed)
  const dateKey = toCareerDateKey(currentDate)

  return SPONSOR_SLOTS.map((entry, idx) => {
    const brands = brandsFor(club, entry.type, companies)
    const brand = brands[(Math.floor(rng.next() * brands.length) + idx) % brands.length]!
    const variance = 0.9 + rng.next() * 0.25
    return {
      type: entry.type,
      sponsorName: brand,
      value: roundToThousands(sponsorMarketValue(club, entry.share) * variance),
      contractUntil: addCareerMonths(dateKey, entry.months),
    }
  })
}

export function signSponsorDeal(club: Club, offer: Sponsorship, currentDate: string): Club {
  const dateKey = toCareerDateKey(currentDate)
  const signingBonus = Math.round(offer.value * SIGNING_BONUS_SHARE)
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
          text: localized('finances.entries.signingBonus', { sponsor: offer.sponsorName }),
          date: dateKey,
        },
      ],
    },
  }
}

export const boardStatus = (confidence: number): BoardConfidenceReport['status'] =>
  confidence >= 60 ? 'secure' : confidence >= 40 ? 'warning' : 'critical'

export function evaluateBoardConfidence(
  club: Club,
  position: number,
  totalTeams: number,
): BoardConfidenceReport {
  const safeTeams = Math.max(2, totalTeams)
  const safePos = Math.max(1, Math.min(safeTeams, position))
  let targetMaxPosition = Math.ceil(safeTeams * 0.75)
  let target = localized('finances.board.avoidRelegation')

  if (club.reputation >= 82) {
    targetMaxPosition = Math.min(safeTeams, 4)
    target = localized('finances.board.titleRace')
  } else if (club.reputation >= 68) {
    targetMaxPosition = Math.ceil(safeTeams * 0.5)
    target = localized('finances.board.topHalf')
  }

  const diff = targetMaxPosition - safePos
  // The last place is a disaster for any club, whatever its goal
  const step = diff < 0 ? Math.max(6, 52 / Math.max(1, safeTeams - targetMaxPosition)) : 6
  const confidence = Math.max(15, Math.min(100, 72 + diff * step))

  return {
    target,
    targetMaxPosition,
    confidence,
    status: boardStatus(confidence),
  }
}
