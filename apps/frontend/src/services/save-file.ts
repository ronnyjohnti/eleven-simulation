import Dexie from 'dexie'
import JSZip from 'jszip'
import { dropInventedLimit, SCHEMA_VERSION } from '@eleven/database-schema'
import type { Save } from '@eleven/shared-types'
import { createDb } from '@/db'
import { nextBackupReminder } from '@/utils/backup'
import savesRepo from '@/db/applicationRepos/savesRepo'

export const SAVE_FILE_EXTENSION = '.elevensave'
const SAVE_FILE_FORMAT = 'eleven-save'
const SAVE_FILE_ENTRY = 'save.json'
/** Without these the career cannot be opened. */
const REQUIRED_TABLES = ['clubs', 'players', 'competitions', 'matches']

type Row = { id: string } & Record<string, unknown>

interface SaveFile {
  format: typeof SAVE_FILE_FORMAT
  schemaVersion: number
  exportedAt: string
  save: Save
  tables: Record<string, Row[]>
}

export type SaveFileErrorCode = 'invalid' | 'newerVersion' | 'notFound'

export class SaveFileError extends Error {
  constructor(readonly code: SaveFileErrorCode) {
    super(`Save file error: ${code}`)
    this.name = 'SaveFileError'
  }
}

/** Packs a save with every table of its world into a single compressed file. */
export async function createSaveFile(saveId: string): Promise<{ name: string; data: Uint8Array; save: Save }> {
  const save = await savesRepo.getById(saveId)
  if (!save) throw new SaveFileError('notFound')

  const db = createDb(saveId)
  const tables: SaveFile['tables'] = {}
  try {
    // One read transaction, so the file never mixes two moments of the career
    await db.transaction('r', db.tables, async () => {
      for (const table of db.tables) tables[table.name] = await table.toArray()
    })
  } finally {
    db.close()
  }

  const content: SaveFile = {
    format: SAVE_FILE_FORMAT,
    schemaVersion: SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    save,
    tables,
  }
  const zip = new JSZip()
  zip.file(SAVE_FILE_ENTRY, JSON.stringify(content))
  const data = await zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' })
  const baseName = save.name.replace(/[^\p{L}\p{N}]+/gu, '_') || 'save'
  return { name: `${baseName}-${save.currentDate.slice(0, 10)}${SAVE_FILE_EXTENSION}`, data, save }
}

/** Downloads the file and returns the career as it is in it. */
export async function downloadSaveFile(saveId: string): Promise<Save> {
  const { name, data, save } = await createSaveFile(saveId)
  const url = URL.createObjectURL(new Blob([data as BlobPart], { type: 'application/zip' }))
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = name
  anchor.click()
  URL.revokeObjectURL(url)
  return save
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isSave(value: unknown): value is Save {
  return (
    isRecord(value) &&
    ['id', 'name', 'playerClubId'].every((key) => typeof value[key] === 'string' && value[key]) &&
    typeof value.currentDate === 'string' &&
    !Number.isNaN(Date.parse(value.currentDate)) &&
    Array.isArray(value.seasons)
  )
}

async function readSaveFile(data: ArrayBuffer | Uint8Array): Promise<SaveFile> {
  let content: unknown
  try {
    const entry = (await JSZip.loadAsync(data)).file(SAVE_FILE_ENTRY)
    content = entry ? JSON.parse(await entry.async('string')) : null
  } catch {
    throw new SaveFileError('invalid')
  }

  if (!isRecord(content) || content.format !== SAVE_FILE_FORMAT) throw new SaveFileError('invalid')
  if (typeof content.schemaVersion !== 'number') throw new SaveFileError('invalid')
  if (content.schemaVersion > SCHEMA_VERSION) throw new SaveFileError('newerVersion')

  const { save, tables } = content
  if (!isSave(save) || !isRecord(tables)) throw new SaveFileError('invalid')
  const rowsAreValid = Object.values(tables).every(
    (rows) =>
      Array.isArray(rows) && rows.every((row) => isRecord(row) && typeof row.id === 'string'),
  )
  const isComplete = REQUIRED_TABLES.every((name) => (tables[name] as Row[] | undefined)?.length)
  const hasClub = (tables.clubs as Row[] | undefined)?.some((club) => club.id === save.playerClubId)
  if (!rowsAreValid || !isComplete || !hasClub) throw new SaveFileError('invalid')

  return content as unknown as SaveFile
}

/** Restores a save file as a new save; an existing save is never overwritten. */
export async function importSaveFile(data: ArrayBuffer | Uint8Array): Promise<Save> {
  const file = await readSaveFile(data)
  const save: Save = {
    ...file.save,
    id: crypto.randomUUID(),
    // The file it comes from is a copy of it
    backupReminderOn: nextBackupReminder(file.save.currentDate),
  }

  // The database is created in its last version, so nothing upgrades the older rows
  if (file.schemaVersion < 8) {
    file.tables.competitions?.forEach((row) => dropInventedLimit(row))
  }

  const db = createDb(save.id)
  try {
    await db.transaction('rw', db.tables, async () => {
      for (const table of db.tables) {
        const rows = file.tables[table.name] ?? []
        await table.bulkPut(
          rows.map((row) => (row.saveId === file.save.id ? { ...row, saveId: save.id } : row)),
        )
      }
    })
    await savesRepo.create(save)
  } catch (cause) {
    db.close()
    await Dexie.delete(db.name)
    throw cause
  }
  db.close()
  return save
}
