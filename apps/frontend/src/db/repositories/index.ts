import { savesTable, playersTable, clubsTable, matchesTable, competitionsTable } from '../index'
import type { Save, Player, Club, Match, Competition } from '@eleven/shared-types'

export const savesRepo = {
  async create(save: Save): Promise<void> {
    await savesTable().add(save)
  },

  async getById(id: string): Promise<Save | undefined> {
    return savesTable().get(id)
  },

  async getAll(): Promise<Save[]> {
    return savesTable().toArray()
  },

  async delete(id: string): Promise<void> {
    await savesTable().delete(id)
  },

  async update(id: string, changes: Partial<Save>): Promise<number> {
    return savesTable().update(id, changes)
  },
}

export const playersRepo = {
  async getByClubId(clubId: string): Promise<Player[]> {
    return playersTable().where({ clubId }).toArray()
  },

  async getById(id: string): Promise<Player | undefined> {
    return playersTable().get(id)
  },
}

export const clubsRepo = {
  async getAll(): Promise<Club[]> {
    return clubsTable().toArray()
  },

  async getById(id: string): Promise<Club | undefined> {
    return clubsTable().get(id)
  },
}

export const matchesRepo = {
  async getByClubId(clubId: string): Promise<Match[]> {
    const homeMatches = await matchesTable().where({ homeClubId: clubId }).toArray()
    const awayMatches = await matchesTable().where({ awayClubId: clubId }).toArray()
    return [...homeMatches, ...awayMatches]
  },

  async getById(id: string): Promise<Match | undefined> {
    return matchesTable().get(id)
  },

  async getUpcoming(): Promise<Match[]> {
    // status is not an index, so we use filter
    return matchesTable()
      .filter((m: Match) => m.status === 'scheduled')
      .toArray()
  },

  async getCompleted(): Promise<Match[]> {
    return matchesTable()
      .filter((m: Match) => m.status === 'simulated')
      .toArray()
  },

  async update(id: string, changes: Partial<Match>): Promise<number> {
    return matchesTable().update(id, changes)
  },

  async bulkPut(matches: Match[]): Promise<void> {
    await matchesTable().bulkPut(matches)
  },
}

export const competitionsRepo = {
  async getById(id: string): Promise<Competition | undefined> {
    return competitionsTable().get(id)
  },

  async getAll(): Promise<Competition[]> {
    return competitionsTable().toArray()
  },

  async update(id: string, changes: Partial<Competition>): Promise<number> {
    return competitionsTable().update(id, changes)
  },
}
