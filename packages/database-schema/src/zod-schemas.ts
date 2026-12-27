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
    leagueId: z.string().optional(),
    clubIds: z.array(z.string()).optional(),
  }),
  z.object({ from: z.literal('ranking'), clubs: z.number().int().positive() }),
  z.object({
    from: z.literal('winners'),
    clubs: z.number().int().positive(),
    clubIds: z.array(z.string()).optional(),
  }),
])

const weekSchema = z.number().int().min(0).max(51)

export const cupDefinitionSchema = z.object({
  id: z.string().min(1),
  name: z.string(),
  country: z.string(),
  foreignPlayerLimit: z.number().int().min(0).nullable().optional(),
  daysAfterLeague: z.number().int().min(3).max(5).optional(),
  notInCups: z.array(z.string()).optional(),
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
      })
      // Keeps the rules of the league, such as its places for promotion
      .passthrough(),
  ),
  cups: z.array(cupDefinitionSchema).optional(),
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
