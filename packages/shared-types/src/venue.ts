/** Who a stadium belongs to. The name of a company is copied here when a career begins. */
export type VenueOwner =
  | { type: 'club'; clubId: string }
  | { type: 'public'; name?: string } // Prefeitura ou governo
  | { type: 'company'; companyId?: string; name?: string } // Empresa ou empresário

/** A stadium, which exists apart from the clubs that play in it. */
export interface Venue {
  id: string
  name: string
  capacity: number
  city?: string
  state?: string
  countryCode?: string
  pitchQuality?: 'poor' | 'regular' | 'good' | 'excellent' | number
  owner: VenueOwner
  /** What each club that does not own it pays for a year, in euros. Absent: by the capacity. */
  yearlyRent?: number
  /** Whether other clubs may choose it. The ones that belong to no club always may. */
  isForRent?: boolean
}

/** What the stadiums cost and bring to a club in a year, in euros. */
export interface VenueBooks {
  upkeep: number // De todos os que são dele, mesmo sem usar
  rentPaid: number
  rentReceived: number
}
