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

export const databaseMetaSchema = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string().optional(),
  startDate: z.string(),
  leagues: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      country: z.string(),
      tier: z.number().int().optional(),
      clubIds: z.array(z.string()),
    }),
  ),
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
