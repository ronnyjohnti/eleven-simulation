import type { Club, Competition, TitleType } from '@eleven/shared-types'

/** Kind of title of a competition, as the base says it or by where its clubs come from. */
export const titleTypeOf = ({
  type,
  country,
  rules,
}: Pick<Competition, 'type' | 'country' | 'rules'>): TitleType =>
  rules.titleType ??
  (type === 'league' ? 'national' : rules.states?.length ? 'regional' : country ? 'cup' : 'continental')

/** The club with the title of an edition, which it only receives once. */
export function withTrophy(
  club: Club,
  competition: Pick<Competition, 'id' | 'name' | 'seasonId' | 'type' | 'country' | 'rules'>,
): Club {
  const { id, name, seasonId } = competition
  const trophy = {
    id: `trophy_${id}_${seasonId}`,
    competitionId: id,
    name,
    year: Number(seasonId),
    type: titleTypeOf(competition),
  }
  const trophies = club.trophies ?? []
  return trophies.some((item) => item.id === trophy.id)
    ? club
    : { ...club, trophies: [...trophies, trophy] }
}
