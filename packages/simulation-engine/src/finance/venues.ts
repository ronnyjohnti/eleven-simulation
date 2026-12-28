import type { Club, Venue, VenueBooks } from '@eleven/shared-types'

const SEAT_UPKEEP_PER_YEAR = 60

/** What a stadium costs in a year, used or not. */
export const seatUpkeep = (capacity: number) => capacity * SEAT_UPKEEP_PER_YEAR

/** What a club that is not the owner pays in a year. */
export const venueRent = ({ yearlyRent, capacity }: Pick<Venue, 'yearlyRent' | 'capacity'>) =>
  yearlyRent ?? seatUpkeep(capacity)

export const isVenueOf = ({ owner }: Pick<Venue, 'owner'>, clubId: string) =>
  owner.type === 'club' && owner.clubId === clubId

/** Whether the club may play there: its own ones, and the others that are for rent. */
export const mayUseVenue = (venue: Venue, clubId: string) =>
  isVenueOf(venue, clubId) || venue.owner.type !== 'club' || venue.isForRent === true

/** In careers from before the stadiums were apart, every club was the owner of its own. */
export const ownsMainStadium = ({ stadium }: Pick<Club, 'stadium'>) => !stadium.isRented

const venueKey = (name: string, countryCode = '') => `${countryCode}:${name.trim().toLowerCase()}`

/**
 * The stadium of each club, for the clubs that have none of the given ones. Clubs of a country
 * that name the same stadium share it, and then it is public.
 */
export function withOwnVenues<T extends Club>(
  clubs: T[],
  venues: Venue[] = [],
): { clubs: T[]; venues: Venue[] } {
  const known = new Set(venues.map(({ id }) => id))
  const byName = new Map(venues.map((venue) => [venueKey(venue.name, venue.countryCode), venue]))
  const added: Venue[] = []
  const settled = clubs.map((club) => {
    if (club.stadiumId && known.has(club.stadiumId)) return club
    const { name, capacity, city, pitchQuality } = club.stadium
    const key = venueKey(name, club.countryCode)
    let venue = byName.get(key)
    if (!venue) {
      venue = {
        id: `stadium-${club.id}`,
        name,
        capacity,
        owner: { type: 'club', clubId: club.id },
        ...(club.countryCode ? { countryCode: club.countryCode } : {}),
        ...(club.state ? { state: club.state } : {}),
        ...(city ? { city } : {}),
        ...(pitchQuality !== undefined ? { pitchQuality } : {}),
      }
      added.push(venue)
      byName.set(key, venue)
    } else if (added.includes(venue)) {
      venue.owner = { type: 'public' }
      venue.capacity = Math.max(venue.capacity, capacity)
    }
    return { ...club, stadiumId: venue.id }
  })
  return { clubs: settled, venues: [...venues, ...added] }
}

/** The clubs with the stadium where they play and what all of theirs cost and bring. */
export function withVenues<T extends Club>(clubs: T[], venues: Venue[]): T[] {
  const byId = new Map(venues.map((venue) => [venue.id, venue]))
  const books = new Map<string, VenueBooks>()
  const booksOf = (clubId: string) => {
    const found = books.get(clubId) ?? { upkeep: 0, rentPaid: 0, rentReceived: 0 }
    books.set(clubId, found)
    return found
  }
  for (const { owner, capacity } of venues) {
    if (owner.type === 'club') booksOf(owner.clubId).upkeep += seatUpkeep(capacity)
  }
  for (const { id, stadiumId } of clubs) {
    const venue = byId.get(stadiumId ?? '')
    if (!venue || isVenueOf(venue, id)) continue
    booksOf(id).rentPaid += venueRent(venue)
    if (venue.owner.type === 'club') booksOf(venue.owner.clubId).rentReceived += venueRent(venue)
  }
  return clubs.map((club) => {
    const venue = byId.get(club.stadiumId ?? '')
    if (!venue) return club
    const { id, name, capacity, city, pitchQuality } = venue
    const { ticketPrice } = club.stadium
    return {
      ...club,
      stadium: {
        id,
        name,
        capacity,
        ...(ticketPrice !== undefined ? { ticketPrice } : {}),
        ...(city ? { city } : {}),
        ...(pitchQuality !== undefined ? { pitchQuality } : {}),
        ...(isVenueOf(venue, club.id) ? {} : { isRented: true }),
      },
      venueBooks: booksOf(club.id),
    }
  })
}
