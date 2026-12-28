import type { ComposerTranslation } from 'vue-i18n'
import { ticketPrice, type DatabaseLeagueDefinition } from '@eleven/database-schema'
import type { Club, Player, Venue } from '@eleven/shared-types'

/** A club to start from, with a stadium of its own. */
export function newClub(
  t: ComposerTranslation,
  league: DatabaseLeagueDefinition | undefined,
): { club: Club; venue: Venue } {
  const id = `clube-${Date.now()}`
  const countryCode = league?.country ?? 'BRA'
  const venue: Venue = {
    id: `stadium-${id}`,
    name: t('patchEditor.fields.newStadium'),
    capacity: 25_000,
    pitchQuality: 'good',
    countryCode,
    owner: { type: 'club', clubId: id },
  }
  const price = ticketPrice(countryCode)
  const club: Club = {
    id,
    name: t('patchEditor.fields.newClub'),
    shortName: 'NCB',
    countryCode,
    competitionId: league?.id ?? '',
    gender: 'male',
    reputation: 65,
    headCoachName: t('patchEditor.fields.newCoach'),
    finances: {
      balance: 1_000_000,
      weeklyWage: 0,
      transferBudget: 500_000,
      revenues: [],
      expenses: [],
      sponsors: [],
      debts: [],
    },
    stadium: {
      name: venue.name,
      capacity: venue.capacity,
      ...(price ? { ticketPrice: price } : {}),
    },
    stadiumId: venue.id,
    tactics: { formation: '4-3-3', style: 'balanced', instructions: [], lineup: [], substitutes: [] },
    aiProfile: {
      type: 'neutral',
      spendingAggression: 50,
      youthFocus: 50,
      tacticalPreference: 'balanced',
    },
    staffIds: [],
    playerIds: [],
    youthAcademy: { level: 5 },
    trophies: [],
  }
  return { club, venue }
}

const AGE = 21
const CONTRACT_YEARS = 3

export function newPlayer(
  t: ComposerTranslation,
  club: Pick<Club, 'id' | 'countryCode'> | undefined,
  startDate: string,
): Player {
  const year = new Date(startDate).getUTCFullYear()
  return {
    id: `player_${Date.now()}`,
    name: t('patchEditor.fields.newPlayer'),
    birthDate: `${year - AGE}-01-01`,
    age: AGE,
    gender: 'male',
    nationality: club?.countryCode ?? 'BRA',
    dominantFoot: 'right',
    positions: [{ code: 'ST', familiarity: 100 }],
    attributes: {
      finishing: 60,
      passing: 55,
      defending: 35,
      speed: 62,
      physical: 60,
      technique: 58,
      reflexes: 15,
    },
    hidden: { consistency: 60, bigGamePerformance: 60, potential: 70, individualPotential: true },
    morale: 80,
    fitness: 100,
    contractUntil: `${year + CONTRACT_YEARS}-12-31T00:00:00Z`,
    salary: 1_500,
    value: 500_000,
    clubId: club?.id ?? null,
    history: [],
  }
}
