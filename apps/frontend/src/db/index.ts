/**
 * DexieJS database instance.
 * Singleton — import this throughout the app.
 * Schema is managed by @eleven/database-schema.
 *
 * Full repository pattern implemented in T-130.
 * For now, tables are accessed directly from this instance.
 */
import { createDatabase } from '@eleven/database-schema'
import type Dexie from 'dexie'

// Singleton instance
export const db: Dexie = createDatabase()

// Convenience accessors — typed properly when shared-types are wired (T-038)
/* eslint-disable @typescript-eslint/no-explicit-any */
export const savesTable = () => (db as any).saves
export const playersTable = () => (db as any).players
export const clubsTable = () => (db as any).clubs
export const matchesTable = () => (db as any).matches
export const competitionsTable = () => (db as any).competitions
export const seasonsTable = () => (db as any).seasons
export const staffTable = () => (db as any).staff
export const transfersTable = () => (db as any).transfers
export const financesTable = () => (db as any).finances
export const trainingPlansTable = () => (db as any).training_plans
/* eslint-enable @typescript-eslint/no-explicit-any */
