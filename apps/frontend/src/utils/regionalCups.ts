import type { Club, CupDefinition, CupGuestClub } from '@eleven/shared-types'

const uniqueGuests = (cups: CupDefinition[], known: Set<string>) => {
  const guests = new Map<string, CupGuestClub>()
  for (const guest of cups.flatMap(({ guestClubs = [] }) => guestClubs)) {
    if (!known.has(guest.id) && !guests.has(guest.id)) guests.set(guest.id, guest)
  }
  return [...guests.values()]
}

/** Clubs of the states that only other cups invite, which may complete a regional one. */
export function regionalGuests(
  cups: CupDefinition[],
  clubs: Club[],
  country: string,
  states: string[],
): CupGuestClub[] {
  const known = new Set(clubs.map(({ id }) => id))
  return uniqueGuests(cups.filter((cup) => cup.country === country), known)
    .filter(({ state }) => state && states.includes(state))
    .map((guest) => ({ ...guest }))
}

/** Guests of other cups that a phase of this one names, and that it does not invite yet. */
export function guestsNamed(
  cup: CupDefinition,
  cups: CupDefinition[],
  clubs: Club[],
): CupGuestClub[] {
  const known = new Set([...clubs, ...(cup.guestClubs ?? [])].map(({ id }) => id))
  const named = new Set(
    cup.phases.flatMap(({ entries = [] }) =>
      entries.flatMap((entry) => ('clubIds' in entry ? (entry.clubIds ?? []) : [])),
    ),
  )
  return uniqueGuests(cups, known)
    .filter(({ id }) => named.has(id))
    .map((guest) => ({ ...guest }))
}
