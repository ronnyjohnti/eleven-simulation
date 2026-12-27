import type { Club, Competition } from '@eleven/shared-types'

/** The club with the title of an edition, which it only receives once. */
export function withTrophy(
  club: Club,
  { id, name, seasonId }: Pick<Competition, 'id' | 'name' | 'seasonId'>,
): Club {
  const trophy = { id: `trophy_${id}_${seasonId}`, competitionId: id, name, year: Number(seasonId) }
  const trophies = club.trophies ?? []
  return trophies.some((item) => item.id === trophy.id)
    ? club
    : { ...club, trophies: [...trophies, trophy] }
}
