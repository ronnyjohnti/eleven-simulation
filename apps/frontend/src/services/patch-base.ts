import type { ImportPayload } from '@eleven/database-schema'
import type { Club, Company, CompanyType, KitSponsorships, Sponsorship } from '@eleven/shared-types'
import { fairSponsorValue, withOwnVenues, withVenues } from '@eleven/simulation-engine'
import { searchable } from '@/utils/careers'

const SHIRT_PLACES: Record<keyof KitSponsorships, Sponsorship['type']> = {
  master: 'master',
  sleeve: 'sleeve',
  back: 'back',
  kitSupplier: 'kit',
}
const DEAL_YEARS = 2

/** The id of a company with that name, which is added when the base has none. */
function companyIdOf(companies: Company[], name: string, type: CompanyType): string {
  const known = companies.find((item) => searchable(item.name) === searchable(name))
  if (known) return known.id
  const slug = searchable(name).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'company'
  let id = slug
  for (let copy = 2; companies.some((item) => item.id === id); copy++) id = `${slug}-${copy}`
  companies.push({ id, name, type })
  return id
}

/**
 * Bases from before the stadiums and the companies were registered had them as texts of the clubs.
 * Here each text becomes a stadium or a company.
 */
export function prepareBase(payload: ImportPayload): void {
  const { database } = payload
  if (!database) return
  const companies = [...(database.companies ?? [])]
  const year = new Date(database.startDate).getUTCFullYear() + DEAL_YEARS
  const { clubs, venues } = withOwnVenues((payload.clubs ?? []) as Club[], database.stadiums)

  payload.clubs = clubs.map((club) => {
    const { kitSponsors = {}, ...rest } = club
    const { sponsors = [], broadcast } = club.finances
    const named = sponsors.map((sponsor) => ({
      ...sponsor,
      companyId:
        sponsor.companyId ??
        companyIdOf(companies, sponsor.sponsorName, sponsor.type === 'kit' ? 'supplier' : 'brand'),
    }))
    for (const [place, type] of Object.entries(SHIRT_PLACES)) {
      const name = kitSponsors[place as keyof KitSponsorships]?.trim()
      if (!name || named.some((sponsor) => sponsor.type === type)) continue
      named.push({
        type,
        sponsorName: name,
        companyId: companyIdOf(companies, name, type === 'kit' ? 'supplier' : 'brand'),
        value: fairSponsorValue(club, type),
        contractUntil: `${year}-12-31`,
      })
    }
    return {
      ...rest,
      finances: {
        ...club.finances,
        sponsors: named,
        ...(broadcast
          ? {
              broadcast: {
                ...broadcast,
                companyId:
                  broadcast.companyId ?? companyIdOf(companies, broadcast.companyName, 'tv'),
              },
            }
          : {}),
      },
    }
  })
  database.stadiums = venues
  database.companies = companies
}

/** What the base repeats in other places, from where the editor changes it. */
export function settleBase(payload: ImportPayload): void {
  const { database, players = [] } = payload
  if (!database) return
  const clubs = (payload.clubs ?? []) as Club[]
  for (const league of database.leagues) {
    league.clubIds = clubs
      .filter(({ competitionId }) => competitionId === league.id)
      .map(({ id }) => id)
  }
  const squads = new Map<string, { ids: string[]; wage: number }>()
  for (const { id, clubId, salary } of players) {
    if (!clubId) continue
    const squad = squads.get(clubId) ?? { ids: [], wage: 0 }
    squad.ids.push(id)
    squad.wage += salary
    squads.set(clubId, squad)
  }
  const settled = withVenues(clubs, database.stadiums ?? [])
  for (const [index, club] of clubs.entries()) {
    const squad = squads.get(club.id)
    club.playerIds = squad?.ids ?? []
    club.finances.weeklyWage = Math.round(squad?.wage ?? 0)
    // What a rented one costs is worked out again when a career begins
    club.stadium = { ...settled[index]!.stadium }
    delete club.stadium.isRented
  }
}
