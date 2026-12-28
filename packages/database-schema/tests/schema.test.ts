/* eslint-disable @typescript-eslint/no-explicit-any */
import 'fake-indexeddb/auto'
import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { bindSchema, createDatabase, dropInventedLimit } from '../src/migrations'
import { SCHEMA_V1, SCHEMA_V2, SCHEMA_V3 } from '../src/schema'
import { BRAZIL_SERIE_A_CLUBS } from '../src/seeds/brazil-serie-a'
import { BRAZIL_SERIE_A_PLAYERS } from '../src/seeds/players-generator'
import Dexie from 'dexie'

describe('database-schema', () => {
  let db: any
  let savesDb: any

  beforeEach(() => {
    Dexie.dependencies.indexedDB = global.indexedDB
    Dexie.dependencies.IDBKeyRange = global.IDBKeyRange
    db = createDatabase('test-schema')
    savesDb = createDatabase()
  })

  afterEach(async () => {
    await db.delete()
    await savesDb.delete()
  })

  it('creates database with V1 schema', () => {
    expect(savesDb.name).toBe('ElevenSimulation')
    expect(savesDb.verno).toBe(1)
    expect(savesDb.tables.map((t: any) => t.name)).toContain('saves')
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

  it('migrates v3 save databases to v6 with transfer_watchlist, transfer_obligations, and inbox_messages without data loss', async () => {
    const legacyName = 'ElevenSimulation__legacy-v3'
    const legacyDb = new Dexie(legacyName)
    legacyDb.version(1).stores(SCHEMA_V1)
    legacyDb.version(2).stores(SCHEMA_V2)
    legacyDb.version(3).stores(SCHEMA_V3)
    await legacyDb.open()
    await legacyDb.table('clubs').put({ id: 'flamengo', name: 'Flamengo', competitionId: 'bra-a', gender: 'male' })
    legacyDb.close()

    const upgradedDb = bindSchema(new Dexie(legacyName))
    await upgradedDb.open()
    expect(upgradedDb.verno).toBe(8)
    expect(await upgradedDb.table('clubs').get('flamengo')).toMatchObject({ id: 'flamengo' })

    await upgradedDb.table('transfer_watchlist').put({
      id: 'watch_1',
      clubId: 'flamengo',
      playerId: 'p_1',
      addedAt: '2026-01-01',
    })
    await upgradedDb.table('transfer_obligations').put({
      id: 'obl_1',
      debtorClubId: 'flamengo',
      creditorClubId: 'palmeiras',
      status: 'current',
    })

    await upgradedDb.table('inbox_messages').put({
      id: 'msg_1',
      clubId: 'flamengo',
      date: '2026-01-01',
      category: 'match',
      title: 'Test',
      subtitle: 'Sub',
      read: false,
    })
    expect((await upgradedDb.table('inbox_messages').where('clubId').equals('flamengo').toArray()).length).toBe(1)

    const watch = await upgradedDb
      .table('transfer_watchlist')
      .where('[clubId+playerId]')
      .equals(['flamengo', 'p_1'])
      .first()
    const obl = await upgradedDb
      .table('transfer_obligations')
      .where('[debtorClubId+status]')
      .equals(['flamengo', 'current'])
      .first()

    expect(watch?.playerId).toBe('p_1')
    expect(obl?.id).toBe('obl_1')
    await upgradedDb.delete()
  })

  it('takes away, from version 8 on, only the limit of foreigners that no database asked for', () => {
    const limitAfter = (country: string, foreignPlayerLimit: number) => {
      const competition = { country, rules: { foreignPlayerLimit } }
      dropInventedLimit(competition)
      return competition.rules.foreignPlayerLimit
    }
    expect(limitAfter('ENG', 10)).toBeNull()
    expect(limitAfter('ENG', 5)).toBe(5)
    expect(limitAfter('BRA', 10)).toBe(10)
  })
})
