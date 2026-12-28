import { z } from 'zod'

export const playerSchema = z
  .object({
    id: z.string(),
    name: z.string(),
    displayName: z.string().optional(),
    age: z.number().int().min(14).max(45),
    gender: z.enum(['male', 'female']),
    nationality: z.string(),
    clubId: z.string().nullable(),
  })
  .passthrough()

export const clubSchema = z
  .object({
    id: z.string(),
    name: z.string(),
    shortName: z.string(),
    gender: z.enum(['male', 'female', 'mixed']),
    reputation: z.number().min(0).max(100),
    countryCode: z.string().optional(),
  })
  .passthrough()

export const competitionSchema = z
  .object({
    id: z.string(),
    name: z.string(),
    type: z.enum(['league', 'cup', 'continental']),
    gender: z.enum(['male', 'female']),
    country: z.string().optional(),
    tier: z.number().int().optional(),
    clubIds: z.array(z.string()),
  })
  .passthrough()

const monthDaySchema = z.string().regex(/^(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/)
export const competitionSeasonSchema = z.object({
  start: monthDaySchema,
  firstMatch: monthDaySchema.optional(),
  lastMatch: monthDaySchema.optional(),
  everyYears: z.number().int().min(1).max(10).optional(),
  editionYear: z.number().int().optional(),
})

const titleTypeSchema = z.enum(['national', 'cup', 'regional', 'continental', 'intercontinental'])

export const venueSchema = z
  .object({
    id: z.string().min(1),
    name: z.string(),
    capacity: z.number().min(0),
    owner: z.discriminatedUnion('type', [
      z.object({ type: z.literal('club'), clubId: z.string() }),
      z.object({ type: z.literal('public'), name: z.string().optional() }),
      z.object({
        type: z.literal('company'),
        companyId: z.string().optional(),
        name: z.string().optional(),
      }),
    ]),
    yearlyRent: z.number().min(0).optional(),
    isForRent: z.boolean().optional(),
  })
  .passthrough()

export const companySchema = z.object({
  id: z.string().min(1),
  name: z.string(),
  type: z.enum(['brand', 'supplier', 'tv', 'investor']),
  countryCode: z.string().optional(),
})

const dealsSchema = z.array(
  z.object({
    role: z.enum(['title', 'partner', 'tv']),
    companyId: z.string(),
    companyName: z.string().optional(),
    value: z.number().min(0),
  }),
)

const placesSchema = z.tuple([z.number().int().positive(), z.number().int().positive()])
const moneySchema = z.number().min(0)

const cupEntrySchema = z.discriminatedUnion('from', [
  z.object({
    from: z.literal('league'),
    leagueId: z.string(),
    places: placesSchema.optional(),
    clubIds: z.array(z.string()).optional(),
  }),
  z.object({ from: z.literal('clubs'), clubIds: z.array(z.string()) }),
  z.object({
    from: z.literal('cup'),
    cupId: z.string(),
    place: z.enum(['champion', 'runnerUp']).optional(),
    leagueId: z.string().optional(),
    clubIds: z.array(z.string()).optional(),
  }),
  z.object({
    from: z.literal('champions'),
    cupId: z.string(),
    editions: z.number().int().positive(),
    clubs: z.number().int().positive(),
    perCountry: z.number().int().positive().optional(),
    clubIds: z.array(z.string()).optional(),
  }),
  z.object({
    from: z.literal('cupPhase'),
    cupId: z.string(),
    phase: z.number().int().positive(),
    clubs: z.number().int().positive(),
    places: placesSchema.optional(),
  }),
  z.object({ from: z.literal('ranking'), clubs: z.number().int().positive() }),
  z.object({
    from: z.literal('winners'),
    clubs: z.number().int().positive(),
    clubIds: z.array(z.string()).optional(),
  }),
])

const weekSchema = z.number().int().min(0).max(51)

const currencySchema = z.string().regex(/^[A-Z]{3}$/)

export const cupDefinitionSchema = z.object({
  id: z.string().min(1),
  name: z.string(),
  country: z.string(),
  foreignPlayerLimit: z.number().int().min(0).nullable().optional(),
  daysAfterLeague: z.number().int().min(3).max(5).optional(),
  notInCups: z.array(z.string()).optional(),
  season: competitionSeasonSchema.optional(),
  championPhase: z.number().int().positive().optional(),
  currency: currencySchema.optional(),
  states: z.array(z.string()).optional(),
  titleType: titleTypeSchema.optional(),
  deals: dealsSchema.optional(),
  prizes: z
    .object({ champion: moneySchema.optional(), runnerUp: moneySchema.optional() })
    .optional(),
  discipline: z
    .object({
      yellowCardBans: z.array(
        z.object({
          yellowCards: z.number().int().positive(),
          matches: z.number().int().positive(),
          untilRound: z.number().int().positive().optional(),
        }),
      ),
      repeatEvery: z.number().int().positive().optional(),
      clearYellowsAfterRound: z.union([z.number().int(), z.array(z.number().int())]).optional(),
    })
    .optional(),
  phases: z
    .array(
      z.object({
        kind: z.enum(['knockout', 'groups', 'swiss']).optional(),
        name: z.string().optional(),
        weeks: z.array(weekSchema).min(1),
        draw: z.enum(['open', 'seeded']).optional(),
        groups: z.number().int().positive().optional(),
        turns: z.union([z.literal(1), z.literal(2)]).optional(),
        qualify: z
          .array(
            z.object({
              places: placesSchema,
              best: z.number().int().positive().optional(),
              phase: z.number().int().positive().optional(),
            }),
          )
          .optional(),
        prize: moneySchema.optional(),
        winPrize: moneySchema.optional(),
        drawPrize: moneySchema.optional(),
        regional: z.boolean().optional(),
        avoidSameState: z.boolean().optional(),
        entries: z.array(cupEntrySchema).optional(),
      }),
    )
    .min(1),
  guestClubs: z
    .array(
      z.object({
        id: z.string().min(1),
        name: z.string(),
        shortName: z.string(),
        reputation: z.number().min(0).max(100),
        state: z.string().optional(),
      }),
    )
    .optional(),
})

export const databaseMetaSchema = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string().optional(),
  startDate: z.string(),
  leagues: z.array(
    z
      .object({
        id: z.string(),
        name: z.string(),
        country: z.string(),
        tier: z.number().int().optional(),
        clubIds: z.array(z.string()),
        season: competitionSeasonSchema.optional(),
        transferWindows: z
          .array(z.object({ start: monthDaySchema, end: monthDaySchema }))
          .optional(),
        currency: currencySchema.optional(),
        titleType: titleTypeSchema.optional(),
        deals: dealsSchema.optional(),
        broadcast: z
          .object({
            model: z.enum(['league', 'individual']),
            total: moneySchema,
            equal: moneySchema,
            position: moneySchema,
            audience: moneySchema,
            companyIds: z.array(z.string()).optional(),
            companyNames: z.array(z.string()).optional(),
          })
          .optional(),
      })
      // Keeps the rules of the league, such as its places for promotion
      .passthrough(),
  ),
  cups: z.array(cupDefinitionSchema).optional(),
  stadiums: z.array(venueSchema).optional(),
  companies: z.array(companySchema).optional(),
})

export const saveSchema = z.object({
  id: z.string(),
  name: z.string(),
  version: z.string(),
  currentDate: z.string(),
  playerClubId: z.string(),
})

export const importPayloadSchema = z
  .object({
    version: z.string(),
    database: databaseMetaSchema.optional(),
    clubs: z.array(clubSchema).optional(),
    players: z.array(playerSchema).optional(),
    competitions: z.array(competitionSchema).optional(),
  })
  .passthrough()

export type PlayerSchema = z.infer<typeof playerSchema>
export type ClubSchema = z.infer<typeof clubSchema>
export type CompetitionSchema = z.infer<typeof competitionSchema>
export type SaveSchema = z.infer<typeof saveSchema>
export type ImportPayloadSchema = z.infer<typeof importPayloadSchema>

/**
 * Validate any value against a Zod schema, returning typed result or throwing.
 */
export function validateWithSchema<T>(schema: z.ZodSchema<T>, value: unknown): T {
  return schema.parse(value)
}
