import type { Club, Player, PositionCode, Venue, VenueOwner } from '@eleven/shared-types'
import { searchable } from './careers'
import { countryIso2 } from './countries'
import { calculatePlayerOverall } from './playerPositions'

export interface ClubFilters {
  search: string
  country: string
  state: string
  leagueId: string
}
export const noClubFilters = (): ClubFilters => ({
  search: '',
  country: '',
  state: '',
  leagueId: '',
})

/** League of the filter for clubs and players that are in none. */
export const NO_LEAGUE = 'none'

const hasTerm = (search: string, ...texts: (string | undefined)[]) =>
  searchable(texts.join(' ')).includes(searchable(search.trim()))

const isOfLeague = (club: Club | undefined, leagueId: string, leagueIds: Set<string>) =>
  leagueId === NO_LEAGUE
    ? !leagueIds.has(club?.competitionId ?? '')
    : club?.competitionId === leagueId

export function filterClubs(clubs: Club[], filters: ClubFilters, leagueIds: Set<string>): Club[] {
  const { search, country, state, leagueId } = filters
  return clubs
    .filter(
      (club) =>
        hasTerm(search, club.name, club.shortName, club.id) &&
        (!country || club.countryCode === country) &&
        (!state || club.state === state) &&
        (!leagueId || isOfLeague(club, leagueId, leagueIds)),
    )
    .sort((a, b) => a.name.localeCompare(b.name))
}

export const PLAYER_SITUATIONS = ['contracted', 'loaned', 'free'] as const
export type PlayerSituation = (typeof PLAYER_SITUATIONS)[number]
export const PLAYER_ORDERS = ['overall', 'name', 'value', 'salary', 'youngest', 'oldest'] as const
export type PlayerOrder = (typeof PLAYER_ORDERS)[number]

export interface PlayerFilters {
  search: string
  leagueId: string
  clubId: string
  nationality: string
  position: PositionCode | ''
  situation: PlayerSituation | ''
  minAge: number | undefined
  maxAge: number | undefined
  minOverall: number | undefined
  maxOverall: number | undefined
}
export const noPlayerFilters = (): PlayerFilters => ({
  search: '',
  leagueId: '',
  clubId: '',
  nationality: '',
  position: '',
  situation: '',
  minAge: undefined,
  maxAge: undefined,
  minOverall: undefined,
  maxOverall: undefined,
})

export const situationOf = ({ clubId, loan }: Player): PlayerSituation =>
  !clubId ? 'free' : loan ? 'loaned' : 'contracted'

/** Age of a player on a day; without the date of birth, the one that the base says. */
export function ageOn({ birthDate, age }: Pick<Player, 'birthDate' | 'age'>, date: string): number {
  if (!birthDate) return age
  const birth = new Date(birthDate)
  const day = new Date(date)
  const years = day.getUTCFullYear() - birth.getUTCFullYear()
  const hadBirthday =
    day.getUTCMonth() > birth.getUTCMonth() ||
    (day.getUTCMonth() === birth.getUTCMonth() && day.getUTCDate() >= birth.getUTCDate())
  return hadBirthday ? years : years - 1
}

const isBetween = (value: number, min: number | undefined, max: number | undefined) =>
  value >= (min ?? -Infinity) && value <= (max ?? Infinity)

const ORDERS: Record<PlayerOrder, (a: Player, b: Player) => number> = {
  overall: (a, b) => calculatePlayerOverall(b) - calculatePlayerOverall(a),
  name: (a, b) => a.name.localeCompare(b.name),
  value: (a, b) => b.value - a.value,
  salary: (a, b) => b.salary - a.salary,
  youngest: (a, b) => (b.birthDate ?? '').localeCompare(a.birthDate ?? '') || a.age - b.age,
  oldest: (a, b) => (a.birthDate ?? '').localeCompare(b.birthDate ?? '') || b.age - a.age,
}

export function filterPlayers(
  players: Player[],
  filters: PlayerFilters,
  order: PlayerOrder,
  base: { clubsById: Map<string, Club>; leagueIds: Set<string>; date: string },
): Player[] {
  const { search, leagueId, clubId, nationality, position, situation } = filters
  const country = countryIso2(nationality)
  return players
    .filter(
      (player) =>
        hasTerm(search, player.name, player.id) &&
        (!clubId || player.clubId === clubId) &&
        (!leagueId ||
          isOfLeague(base.clubsById.get(player.clubId ?? ''), leagueId, base.leagueIds)) &&
        (!nationality || countryIso2(player.nationality) === country) &&
        (!position || player.positions.some(({ code }) => code === position)) &&
        (!situation || situationOf(player) === situation) &&
        isBetween(ageOn(player, base.date), filters.minAge, filters.maxAge) &&
        isBetween(calculatePlayerOverall(player), filters.minOverall, filters.maxOverall),
    )
    .sort(ORDERS[order])
}

export interface VenueFilters {
  search: string
  country: string
  owner: VenueOwner['type'] | ''
}
export const noVenueFilters = (): VenueFilters => ({ search: '', country: '', owner: '' })

export const filterVenues = (venues: Venue[], { search, country, owner }: VenueFilters): Venue[] =>
  venues
    .filter(
      (venue) =>
        hasTerm(search, venue.name, venue.city, venue.id) &&
        (!country || venue.countryCode === country) &&
        (!owner || venue.owner.type === owner),
    )
    .sort((a, b) => a.name.localeCompare(b.name))
