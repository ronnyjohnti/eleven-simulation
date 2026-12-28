import Dexie, { type EntityTable } from 'dexie'

export interface CustomGraphic {
  id: string // e.g. "club:flamengo" or "face:319221" or "face:fm_319221"
  type: 'club' | 'face'
  key: string // e.g. "flamengo" or "319221"
  mimeType: string
  blob: Blob
  updatedAt: number
}

class GraphicsDatabase extends Dexie {
  graphics!: EntityTable<CustomGraphic, 'id'>

  constructor() {
    super('ElevenSimulation__Graphics')
    this.version(1).stores({
      graphics: 'id, type, key, updatedAt',
    })
  }
}

export const graphicsDb = new GraphicsDatabase()

const memoryCache = new Map<string, string>()

/**
 * Salva ou atualiza uma imagem customizada no IndexedDB
 */
export async function saveCustomGraphic(
  type: 'club' | 'face',
  key: string,
  blob: Blob,
): Promise<void> {
  const normalizedKey = key.toLowerCase().trim()
  const id = `${type}:${normalizedKey}`
  await graphicsDb.graphics.put({
    id,
    type,
    key: normalizedKey,
    mimeType: blob.type || 'image/png',
    blob,
    updatedAt: Date.now(),
  })

  // Invalida cache de URL se existir
  if (memoryCache.has(id)) {
    URL.revokeObjectURL(memoryCache.get(id)!)
    memoryCache.delete(id)
  }
}

/**
 * Obtém URL de objeto (ObjectURL) para uso em <img :src="...">
 */
export async function getCustomGraphicUrl(
  type: 'club' | 'face',
  key: string,
): Promise<string | null> {
  if (!key) return null
  const normalizedKey = key.toLowerCase().trim()
  const id = `${type}:${normalizedKey}`

  if (memoryCache.has(id)) {
    return memoryCache.get(id)!
  }

  const record = await graphicsDb.graphics.get(id)
  if (!record || !record.blob) return null

  const url = URL.createObjectURL(record.blob)
  memoryCache.set(id, url)
  return url
}

/** Keys of the images installed in this browser. */
export async function listCustomGraphicKeys(type: 'club' | 'face'): Promise<Set<string>> {
  const ids = await graphicsDb.graphics.where('type').equals(type).primaryKeys()
  return new Set(ids.map((id) => id.slice(type.length + 1)))
}

export async function getCustomGraphicBlob(
  type: 'club' | 'face',
  key: string,
): Promise<Blob | null> {
  return (await graphicsDb.graphics.get(`${type}:${key}`))?.blob ?? null
}

/**
 * Retorna contagem de imagens customizadas
 */
export async function getCustomGraphicsStats(): Promise<{ clubs: number; faces: number }> {
  const all = await graphicsDb.graphics.toArray()
  let clubs = 0
  let faces = 0
  for (const item of all) {
    if (item.type === 'club') clubs++
    else if (item.type === 'face') faces++
  }
  return { clubs, faces }
}

/**
 * Limpa todas as imagens customizadas
 */
export async function clearCustomGraphics(): Promise<void> {
  for (const url of memoryCache.values()) {
    URL.revokeObjectURL(url)
  }
  memoryCache.clear()
  await graphicsDb.graphics.clear()
}
