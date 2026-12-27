import type { Competition, SeasonSnapshot, Standing } from '@eleven/shared-types'

export interface CareerSeason {
  year: number
  clubId: string
  league: Competition | null
  /** Where the managed club finished, or is now. */
  position: number | null
  row: Standing | null
  titles: string[]
  /** Nothing while the season is being played. */
  snapshot: SeasonSnapshot | null
}

function describeSeason(
  competitions: Competition[],
  seasonId: string,
  clubId: string,
): Pick<CareerSeason, 'league' | 'position' | 'row' | 'titles'> {
  const ofClub = competitions.filter(
    (item) => item.seasonId === seasonId && item.clubIds.includes(clubId),
  )
  const league = ofClub.find((item) => item.type === 'league') ?? null
  const index = (league?.standings ?? []).findIndex((row) => row.clubId === clubId)
  const cups = ofClub.filter((item) => item.type === 'cup' && item.championId === clubId)
  return {
    league,
    position: index >= 0 ? index + 1 : null,
    row: league?.standings?.[index] ?? null,
    titles: [...(league && index === 0 ? [league.name] : []), ...cups.map(({ name }) => name)],
  }
}

/** Every season of the manager, the current one first. */
export function careerSeasons(
  snapshots: SeasonSnapshot[],
  competitions: Competition[],
  currentClubId: string,
): CareerSeason[] {
  const past = snapshots.map((snapshot) => {
    const clubId = snapshot.managedClubId ?? currentClubId
    return {
      year: snapshot.year,
      clubId,
      snapshot,
      ...describeSeason(competitions, snapshot.seasonId, clubId),
    }
  })
  // Each country has its own calendar, so the season is the one of the league of the club
  const latest = competitions
    .filter((item) => item.type === 'league' && item.clubIds.includes(currentClubId))
    .reduce((max, { seasonId }) => (seasonId > max ? seasonId : max), '')
  if (!latest || snapshots.some(({ seasonId }) => seasonId === latest)) return past.reverse()
  const { titles, ...current } = describeSeason(competitions, latest, currentClubId)
  return [
    {
      year: Number(latest),
      clubId: currentClubId,
      snapshot: null,
      ...current,
      // Leading the table is not a title yet, but a cup may already be won
      titles: titles.filter((name) => name !== current.league?.name),
    },
    ...past.reverse(),
  ]
}
