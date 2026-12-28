import type { ImportPayload } from '@eleven/database-schema'
import type { Club, CupEntry, Player } from '@eleven/shared-types'
import { isVenueOf } from '@eleven/simulation-engine'

const clubsOf = (payload: ImportPayload) => (payload.clubs ?? []) as Club[]

function replaceIn(ids: string[] | undefined, from: string, to: string): void {
  const index = ids?.indexOf(from) ?? -1
  if (index >= 0) ids![index] = to
}

/** Changes the id of a club wherever the base names it. Answers false when the id is taken. */
export function renameClub(payload: ImportPayload, from: string, to: string): boolean {
  const club = clubsOf(payload).find(({ id }) => id === from)
  if (!club || !to || clubsOf(payload).some(({ id }) => id === to)) return false
  club.id = to
  for (const player of payload.players ?? []) {
    if (player.clubId === from) player.clubId = to
    if (player.loan?.loanedFromClubId === from) player.loan.loanedFromClubId = to
    for (const entry of player.history ?? []) if (entry.clubId === from) entry.clubId = to
  }
  for (const { owner } of payload.database?.stadiums ?? []) {
    if (owner.type === 'club' && owner.clubId === from) owner.clubId = to
  }
  for (const league of payload.database?.leagues ?? []) replaceIn(league.clubIds, from, to)
  const entries = (payload.database?.cups ?? []).flatMap(({ phases }) =>
    phases.flatMap((phase): CupEntry[] => phase.entries ?? []),
  )
  for (const entry of entries) if ('clubIds' in entry) replaceIn(entry.clubIds, from, to)
  return true
}

export function renamePlayer(payload: ImportPayload, from: string, to: string): boolean {
  const players = payload.players ?? []
  const player = players.find(({ id }) => id === from)
  if (!player || !to || players.some(({ id }) => id === to)) return false
  player.id = to
  return true
}

/** Without the club its players are free, and its stadiums go to the city if others play there. */
export function removeClub(payload: ImportPayload, clubId: string): void {
  payload.clubs = clubsOf(payload).filter(({ id }) => id !== clubId)
  for (const player of payload.players ?? []) {
    if (player.clubId === clubId) {
      player.clubId = null
      delete player.loan
    } else if (player.loan?.loanedFromClubId === clubId) delete player.loan
  }
  const { database } = payload
  if (!database?.stadiums) return
  const inUse = new Set(clubsOf(payload).map(({ stadiumId }) => stadiumId))
  database.stadiums = database.stadiums.filter(
    (venue) => !isVenueOf(venue, clubId) || inUse.has(venue.id),
  )
  for (const venue of database.stadiums) {
    if (isVenueOf(venue, clubId)) venue.owner = { type: 'public' }
  }
}

/** The player signs with another club, or with none. */
export function transferPlayer(player: Player, clubId: string | null, squad: Player[]): void {
  if (player.clubId === clubId) return
  player.clubId = clubId
  if (!clubId || player.loan?.loanedFromClubId === clubId) delete player.loan
  // Two players of a club never share a number
  if (!clubId || squad.some(({ shirtNumber }) => shirtNumber === player.shirtNumber)) {
    delete player.shirtNumber
  }
}

/** How many contracts name each company. */
export function companyUses(payload: ImportPayload): Map<string, number> {
  const uses = new Map<string, number>()
  const add = (id: string | undefined) => {
    if (id) uses.set(id, (uses.get(id) ?? 0) + 1)
  }
  const { leagues = [], cups = [], stadiums = [] } = payload.database ?? {}
  for (const { finances } of clubsOf(payload)) {
    finances.sponsors.forEach(({ companyId }) => add(companyId))
    add(finances.broadcast?.companyId)
  }
  for (const { deals = [] } of [...leagues, ...cups]) deals.forEach(({ companyId }) => add(companyId))
  for (const { broadcast } of leagues) broadcast?.companyIds?.forEach(add)
  for (const { owner } of stadiums) if (owner.type === 'company') add(owner.companyId)
  return uses
}

/** The company leaves with every contract that names it. */
export function removeCompany(payload: ImportPayload, companyId: string): void {
  const { database } = payload
  if (!database) return
  const isOther = (item: { companyId?: string }) => item.companyId !== companyId
  for (const { finances } of clubsOf(payload)) {
    finances.sponsors = finances.sponsors.filter(isOther)
    if (finances.broadcast && !isOther(finances.broadcast)) delete finances.broadcast
  }
  for (const competition of [...database.leagues, ...(database.cups ?? [])]) {
    if (competition.deals) competition.deals = competition.deals.filter(isOther)
  }
  for (const { broadcast } of database.leagues) {
    if (broadcast?.companyIds) {
      broadcast.companyIds = broadcast.companyIds.filter((id) => id !== companyId)
    }
  }
  for (const venue of database.stadiums ?? []) {
    if (venue.owner.type === 'company' && !isOther(venue.owner)) venue.owner = { type: 'company' }
  }
  database.companies = (database.companies ?? []).filter(({ id }) => id !== companyId)
}
