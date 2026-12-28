import type { CupDefinition, CupGuestClub, Player } from '@eleven/shared-types'
import type { ClubSeed } from './brazil-serie-a'
import { COPA_DO_BRASIL } from './brazil-cup-clubs'
import type { DatabaseDefinition } from './databases'
import { generatePlayersForClubs } from './players-generator'

export type CupClubSeed = ClubSeed & CupGuestClub & { countryCode: string }

const PLAYERS_PER_CLUB = 20
/** The generator does not go below this level, so weaker squads are scaled down from it. */
const GENERATOR_REPUTATION = 55
const MIN_STRENGTH = 0.7

/** Cups of a database. The ones from before cups were defined get the Copa do Brasil. */
export function getDatabaseCups({ cups, leagues }: DatabaseDefinition): CupDefinition[] {
  return cups ?? (leagues.some(({ id }) => id === 'br-serie-a') ? [COPA_DO_BRASIL] : [])
}

/**
 * The guest clubs that join a world: the ones a phase names and then, in the order of the cup, as
 * many as are missing.
 */
export function getMissingCupClubs(
  cup: CupDefinition,
  existingIds: string[],
  missing: number,
): CupClubSeed[] {
  const existing = new Set(existingIds)
  const named = new Set(
    cup.phases.flatMap(({ entries = [] }) =>
      entries.flatMap((entry) => (entry.from === 'clubs' ? entry.clubIds : [])),
    ),
  )
  const guests = (cup.guestClubs ?? []).filter(({ id }) => !existing.has(id))
  const others = guests.filter(
    ({ id, state }) =>
      !named.has(id) && (!cup.states?.length || (state && cup.states.includes(state))),
  )
  return [
    ...guests.filter(({ id }) => named.has(id)),
    ...others.slice(0, Math.max(0, missing)),
  ]
    .map((club) => ({
      ...club,
      countryCode: cup.country,
      gender: 'male',
      aiProfile: {
        type: 'seller',
        spendingAggression: 20,
        youthFocus: 50,
        tacticalPreference: 'balanced',
      },
    }))
}

/** Squads as strong as the reputation of each club, under contract from the given year on. */
export function generateCupClubPlayers(
  clubs: CupClubSeed[],
  year: number,
  idPrefix: string,
): Player[] {
  const strengths = new Map(
    clubs.map(({ id, reputation }) => [
      id,
      MIN_STRENGTH + (1 - MIN_STRENGTH) * Math.min(1, reputation / GENERATOR_REPUTATION),
    ]),
  )
  return generatePlayersForClubs(
    clubs.map((club) => ({
      ...club,
      reputation: Math.max(GENERATOR_REPUTATION, club.reputation),
    })),
    { seed: 45678, playersPerClub: PLAYERS_PER_CLUB, idPrefix },
  ).map((player, index) => {
    const strength = strengths.get(player.clubId ?? '') ?? 1
    const scaled = (value: number) => Math.round(value * strength)
    const { attributes } = player
    return {
      ...player,
      displayName: player.name,
      attributes: {
        finishing: scaled(attributes.finishing),
        passing: scaled(attributes.passing),
        defending: scaled(attributes.defending),
        speed: scaled(attributes.speed),
        physical: scaled(attributes.physical),
        technique: scaled(attributes.technique),
        reflexes: scaled(attributes.reflexes),
      },
      hidden: { ...player.hidden, potential: scaled(player.hidden.potential) },
      // From R$ 2 thousand to R$ 14 thousand a month, by the size of the club
      salary: Math.round(500 + 3000 * ((strength - MIN_STRENGTH) / (1 - MIN_STRENGTH)) ** 3),
      contractUntil: `${year + (index % 3)}-12-31T00:00:00.000Z`,
    }
  })
}
