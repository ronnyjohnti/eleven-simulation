import type { Club, Venue } from '@eleven/shared-types'
import { homeMatchRevenue, matchdayCosts } from './calculator'
import { venueRent } from './venues'

/** Home matches of a club in an average year. */
const HOME_MATCHES_PER_YEAR = 25
/** A club of the computer only leaves its stadium for a clear advantage. */
const MIN_GAIN_SHARE = 0.1

const ticketsOfYear = (club: Club) =>
  (homeMatchRevenue(club) - matchdayCosts(club)) * HOME_MATCHES_PER_YEAR

/** What a club gains in a year by playing in another stadium, with the rent of both, in euros. */
export function venueGain(club: Club, venue: Venue): number {
  const there: Club = { ...club, stadium: { ...club.stadium, capacity: venue.capacity } }
  const rentNow = club.venueBooks?.rentPaid ?? 0
  return Math.round(ticketsOfYear(there) - venueRent(venue) - (ticketsOfYear(club) - rentNow))
}

/** Clubs that would accept to rent the stadium: nearby ones that earn more with it. */
export function interestedTenants(venue: Venue, clubs: Club[]): { club: Club; gain: number }[] {
  const isNear = ({ countryCode, state }: Club) =>
    countryCode === venue.countryCode && (!venue.state || !state || state === venue.state)
  return clubs
    .filter(
      (club) =>
        club.stadiumId !== venue.id &&
        !(venue.owner.type === 'club' && venue.owner.clubId === club.id) &&
        isNear(club),
    )
    .map((club) => ({ club, gain: venueGain(club, venue) }))
    .filter(({ gain }) => gain > venueRent(venue) * MIN_GAIN_SHARE)
    .sort((a, b) => b.gain - a.gain)
}
