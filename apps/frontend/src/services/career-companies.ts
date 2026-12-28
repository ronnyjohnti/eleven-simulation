import type { Club, CompetitionDeal, Venue } from '@eleven/shared-types'
import type { DatabaseDefinition, DatabaseLeagueDefinition } from '@eleven/database-schema'

/** The base names companies by their ids; a career keeps the names, which is what it shows. */
export function withCompanyNames<T extends Club>(
  definition: DatabaseDefinition,
  clubs: T[],
): { definition: DatabaseDefinition; clubs: T[] } {
  const { companies = [], leagues, cups, stadiums } = definition
  const names = new Map(companies.map(({ id, name }) => [id, name]))

  const namedDeals = <D extends { deals?: CompetitionDeal[] }>(competition: D): D =>
    competition.deals
      ? {
          ...competition,
          deals: competition.deals.flatMap((deal) => {
            const companyName = names.get(deal.companyId) ?? deal.companyName
            return companyName ? [{ ...deal, companyName }] : []
          }),
        }
      : competition

  const withBroadcasters = (league: DatabaseLeagueDefinition): DatabaseLeagueDefinition => {
    if (!league.broadcast) return league
    const { companyIds = [] } = league.broadcast
    const chosen = companyIds.flatMap((id) => names.get(id) ?? [])
    const ofCountry = companies.filter(
      ({ type, countryCode }) => type === 'tv' && (!countryCode || countryCode === league.country),
    )
    const companyNames = chosen.length > 0 ? chosen : ofCountry.map(({ name }) => name)
    return companyNames.length > 0
      ? { ...league, broadcast: { ...league.broadcast, companyNames } }
      : league
  }

  const withOwner = (venue: Venue): Venue => {
    const { owner } = venue
    const name = owner.type === 'company' ? names.get(owner.companyId ?? '') : undefined
    return name ? { ...venue, owner: { ...owner, name } as Venue['owner'] } : venue
  }

  return {
    definition: {
      ...definition,
      leagues: leagues.map((league) => withBroadcasters(namedDeals(league))),
      ...(cups ? { cups: cups.map(namedDeals) } : {}),
      ...(stadiums ? { stadiums: stadiums.map(withOwner) } : {}),
    },
    clubs: clubs.map((club) => {
      const { sponsors = [], broadcast } = club.finances
      const tv = names.get(broadcast?.companyId ?? '')
      if (!tv && !sponsors.some(({ companyId }) => companyId)) return club
      return {
        ...club,
        finances: {
          ...club.finances,
          sponsors: sponsors.map((sponsor) => ({
            ...sponsor,
            sponsorName: names.get(sponsor.companyId ?? '') ?? sponsor.sponsorName,
          })),
          ...(broadcast && tv ? { broadcast: { ...broadcast, companyName: tv } } : {}),
        },
      }
    }),
  }
}
