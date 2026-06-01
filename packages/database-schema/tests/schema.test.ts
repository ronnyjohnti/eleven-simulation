/* eslint-disable @typescript-eslint/no-explicit-any */
import 'fake-indexeddb/auto'
import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { createDatabase } from '../src/migrations'
import { BRAZIL_SERIE_A_CLUBS } from '../src/seeds/brazil-serie-a'
import { BRAZIL_SERIE_A_PLAYERS } from '../src/seeds/players-generator'
import Dexie from 'dexie'

describe('database-schema', () => {
  let db: any

  beforeEach(() => {
    Dexie.dependencies.indexedDB = global.indexedDB
    Dexie.dependencies.IDBKeyRange = global.IDBKeyRange
    db = createDatabase()
  })

  afterEach(async () => {
    await db.delete()
  })

  it('creates database with V1 schema', () => {
    expect(db.name).toBe('ElevenSimulation')
    expect(db.verno).toBe(1)
    expect(db.tables.map((t: any) => t.name)).toContain('saves')
    expect(db.tables.map((t: any) => t.name)).toContain('players')
    expect(db.tables.map((t: any) => t.name)).toContain('clubs')
  })

  it('can load and query brazil clubs seed data', async () => {
    await db.table('clubs').bulkAdd(BRAZIL_SERIE_A_CLUBS)
    const clubs = await db.table('clubs').toArray()
    
    expect(clubs.length).toBe(20)
    expect(clubs.find((c: any) => c.id === 'flamengo')).toBeDefined()
    expect(clubs[0].aiProfile).toBeDefined()
  })

  it('can load and query generated players seed data', async () => {
    await db.table('players').bulkAdd(BRAZIL_SERIE_A_PLAYERS)
    const players = await db.table('players').toArray()
    
    expect(players.length).toBe(500) // 20 clubs * 25 players
    expect(players[0].attributes).toBeDefined()
    
    const flamengoPlayers = await db.table('players').where('clubId').equals('flamengo').toArray()
    expect(flamengoPlayers.length).toBe(25)
  })
})
