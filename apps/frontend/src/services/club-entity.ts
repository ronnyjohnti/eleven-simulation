import type { Club, Player } from '@eleven/shared-types'
import { ticketPrice, type ClubSeed } from '@eleven/database-schema'

/** A complete club of a save, from the few facts that a database keeps about it. */
export function buildClubEntity(
  club: ClubSeed & { countryCode?: string; stadiumName?: string; crestUrl?: string; colors?: { primary: string; secondary: string } },
  leagueId: string,
  countryCode: string | undefined,
  players: Player[],
): Club & { competitionId: string; crestUrl?: string } {
  const averageTicket = ticketPrice(countryCode ?? club.countryCode)
  return {
    ...club,
    competitionId: leagueId,
    ...(countryCode || club.countryCode ? { countryCode: countryCode ?? club.countryCode } : {}),
    colors: club.colors ?? { primary: '#27272A', secondary: '#52525B' },
    finances: {
      balance: club.reputation * 100_000,
      weeklyWage: 0,
      transferBudget: club.reputation * 10_000,
      revenues: [],
      expenses: [],
      sponsors: [],
      debts: [],
    },
    stadium: {
      name: club.stadiumName ?? `${club.shortName} Arena`,
      capacity: 20_000 + club.reputation * 500,
      ...(averageTicket ? { ticketPrice: averageTicket } : {}),
    },
    tactics: {
      formation: '4-3-3',
      style:
        club.aiProfile.tacticalPreference === 'offensive' ||
        club.aiProfile.tacticalPreference === 'defensive'
          ? club.aiProfile.tacticalPreference
          : 'balanced',
      instructions: [],
      lineup: [],
      substitutes: [],
    },
    staffIds: [],
    playerIds: players.filter((player) => player.clubId === club.id).map((player) => player.id),
    youthAcademy: { level: Math.max(1, Math.round(club.reputation / 10)) },
  }
}
