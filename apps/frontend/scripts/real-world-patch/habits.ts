import type { DatabaseDefinition } from '@eleven/database-schema'
import type { Club, Venue } from '@eleven/shared-types'

/** How much each club bets on youth, from 0 to 100. An estimate, as the pitches are. */
const YOUTH_FOCUS: Record<number, string[]> = {
  90: ['ajax', 'athletic-bilbao', 'independiente-del-valle', 'salzburg', 'santos'],
  80: [
    'argentinos-juniors', 'barcelona', 'benfica', 'brighton', 'defensor-sporting', 'dinamo-zagreb',
    'dortmund', 'genk', 'palmeiras', 'rb-leipzig', 'real-sociedad', 'red-bull-bragantino',
    'sporting-cp', 'velez',
  ],
  70: [
    'athletico-paranaense', 'atalanta', 'celta-vigo', 'chelsea', 'city-torque', 'feyenoord',
    'fluminense', 'freiburg', 'gremio', 'internacional', 'lanus', 'lille', 'lyon', 'midtjylland',
    'monaco', 'porto', 'psv', 'river-plate', 'sao-paulo', 'stuttgart', 'valencia', 'villarreal',
  ],
  40: ['botafogo', 'cruz-azul', 'flamengo', 'fulham', 'monterrey', 'napoli', 'west-ham'],
  30: ['al-ahli', 'al-hilal', 'fenerbahce', 'galatasaray', 'inter', 'inter-miami'],
}
const FOCUS_OF = new Map(
  Object.entries(YOUTH_FOCUS).flatMap(([focus, ids]) => ids.map((id) => [id, Number(focus)])),
)

/** The bigger the best club that plays there, the better the pitch is looked after. */
const PITCHES: { from: number; quality: Venue['pitchQuality'] }[] = [
  { from: 85, quality: 'excellent' },
  { from: 70, quality: 'good' },
  { from: 55, quality: 'regular' },
  { from: 0, quality: 'poor' },
]

export function withHabits<Base extends { database: DatabaseDefinition; clubs: Club[] }>(
  base: Base,
): Base {
  const known = new Set(base.clubs.map(({ id }) => id))
  const missing = [...FOCUS_OF.keys()].filter((id) => !known.has(id))
  if (missing.length > 0) throw new Error(`Unknown clubs: ${missing.join(', ')}`)
  return {
    ...base,
    database: {
      ...base.database,
      stadiums: (base.database.stadiums ?? []).map((venue) => {
        const tenants = base.clubs.filter(({ stadiumId }) => stadiumId === venue.id)
        if (tenants.length === 0) return venue
        const best = Math.max(...tenants.map(({ reputation }) => reputation))
        const { quality } = PITCHES.find(({ from }) => best >= from)!
        return { ...venue, pitchQuality: quality }
      }),
    },
    clubs: base.clubs.map((club) => ({
      ...club,
      aiProfile: {
        ...club.aiProfile,
        youthFocus: FOCUS_OF.get(club.id) ?? club.aiProfile.youthFocus,
      },
    })),
  }
}
