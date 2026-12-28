import { LocalizedError, localized } from '@eleven/simulation-engine'
import JSZip from 'jszip'
import type { ImportPayload } from '@eleven/database-schema'
import { saveCustomGraphic } from './custom-graphics'
import { saveCustomDatabaseFromImport } from './custom-databases'

export interface ElevenPatchMeta {
  version: string
  name: string
  description?: string
  author?: string
  createdAt?: string
}

export interface ElevenPatchPackage {
  meta: ElevenPatchMeta
  database: ImportPayload
  clubLogos: Map<string, Blob> // key: clubId, value: image blob
  playerFaces: Map<string, Blob> // key: playerId (e.g. "319221" or "fm_319221"), value: image blob
  credits?: FaceCredits // Authors and licenses of the photos, which go wherever the photos go
}

export type FaceCredits = Record<string, unknown>

const CREDITS_FILE = 'face-credits.json'
const MIME_TYPES: Record<string, string> = {
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  webp: 'image/webp',
}

/** Images are already compressed, and doing it again takes long and saves nothing. */
const STORED = { compression: 'STORE' } as const

function imageExtension({ type }: Blob): string {
  if (type.includes('webp')) return 'webp'
  return type.includes('jp') ? 'jpg' : 'png'
}

/**
 * Cria um arquivo .elevenpatch (ZIP) com database.json e a pasta /graphics
 */
export async function createElevenPatch(
  patchData: ElevenPatchPackage,
  onProgress?: (percent: number) => void,
): Promise<Blob> {
  const zip = new JSZip()

  // Arquivo de metadados
  zip.file('patch.json', JSON.stringify(patchData.meta, null, 2))

  // Base de dados principal
  zip.file('database.json', JSON.stringify(patchData.database, null, 2))

  if (patchData.credits && Object.keys(patchData.credits).length > 0) {
    zip.file(CREDITS_FILE, JSON.stringify(patchData.credits, null, 2))
  }

  // Pasta de gráficos
  const graphicsFolder = zip.folder('graphics')
  if (graphicsFolder) {
    const clubsFolder = graphicsFolder.folder('clubs')
    const facesFolder = graphicsFolder.folder('faces')

    if (clubsFolder && patchData.clubLogos) {
      for (const [clubId, blob] of patchData.clubLogos.entries()) {
        const ext = imageExtension(blob)
        clubsFolder.file(`${clubId}.${ext}`, blob, STORED)
      }
    }

    if (facesFolder && patchData.playerFaces) {
      for (const [faceId, blob] of patchData.playerFaces.entries()) {
        const cleanId = faceId.startsWith('fm_') ? faceId.slice(3) : faceId
        const ext = imageExtension(blob)
        facesFolder.file(`face_${cleanId}.${ext}`, blob, STORED)
      }
    }
  }

  const content = await zip.generateAsync(
    {
      type: 'blob',
      compression: 'DEFLATE',
      compressionOptions: { level: 6 },
    },
    (metadata) => {
      onProgress?.(metadata.percent)
    },
  )

  return content
}

/**
 * Lê e descompacta um arquivo .elevenpatch (ou .zip com estrutura de patch)
 */
export async function readElevenPatch(
  file: File | Blob,
  onProgress?: (percent: number) => void,
): Promise<ElevenPatchPackage> {
  onProgress?.(10)
  const zip = await JSZip.loadAsync(file)

  let meta: ElevenPatchMeta = {
    version: '1.0.0',
    name: '',
  }

  if (zip.file('patch.json')) {
    const metaStr = await zip.file('patch.json')!.async('string')
    try {
      meta = JSON.parse(metaStr)
    } catch {
      // Usa fallback
    }
  }

  onProgress?.(30)
  let database: ImportPayload
  const dbFile = zip.file('database.json') || zip.file('patch-data.json')
  if (dbFile) {
    const dbStr = await dbFile.async('string')
    database = JSON.parse(dbStr)
  } else {
    throw new LocalizedError(localized('errors.patchWithoutDatabase'))
  }

  let credits: FaceCredits = {}
  try {
    credits = JSON.parse((await zip.file(CREDITS_FILE)?.async('string')) ?? '{}')
  } catch {
    // The photos are still usable
  }

  const clubLogos = new Map<string, Blob>()
  const playerFaces = new Map<string, Blob>()

  onProgress?.(50)
  const imageFiles: Array<{ path: string; file: JSZip.JSZipObject }> = []

  zip.forEach((relativePath, zipEntry) => {
    if (!zipEntry.dir && (relativePath.startsWith('graphics/') || relativePath.startsWith('clubs/') || relativePath.startsWith('faces/'))) {
      imageFiles.push({ path: relativePath, file: zipEntry })
    }
  })

  let count = 0
  for (const item of imageFiles) {
    const filename = item.path.split('/').pop() || ''
    // The file inside the package has no type, and without it a photo would be exported as PNG
    const type = MIME_TYPES[filename.split('.').pop()?.toLowerCase() ?? '']
    if (!type) continue
    const blob = new Blob([await item.file.async('arraybuffer')], { type })
    const baseName = filename.replace(/\.[^/.]+$/, '')

    if (item.path.includes('/clubs/') || item.path.startsWith('clubs/')) {
      clubLogos.set(baseName.toLowerCase(), blob)
    } else if (item.path.includes('/faces/') || item.path.startsWith('faces/')) {
      // face_319221 -> 319221
      const cleanKey = baseName.replace(/^face_/, '').toLowerCase()
      playerFaces.set(cleanKey, blob)
    }
    count++
    onProgress?.(50 + Math.floor((count / (imageFiles.length || 1)) * 40))
  }

  onProgress?.(100)
  return {
    meta,
    database,
    clubLogos,
    playerFaces,
    credits,
  }
}

/**
 * Importa um pacote .elevenpatch instalando a database e os gráficos no IndexedDB
 */
export async function installElevenPatch(
  patchPkg: ElevenPatchPackage,
  onProgress?: (current: number, total: number) => void,
): Promise<{ success: boolean; clubsImported: number; facesImported: number }> {
  // 1. Salvar database no armazenamento customizado de databases
  if (patchPkg.database.database) {
    await saveCustomDatabaseFromImport(patchPkg.database)
  }

  let clubsCount = 0
  let facesCount = 0
  const total = patchPkg.clubLogos.size + patchPkg.playerFaces.size

  // 2. Salvar escudos de clubes no IndexedDB
  for (const [clubId, blob] of patchPkg.clubLogos.entries()) {
    await saveCustomGraphic('club', clubId, blob)
    clubsCount++
    onProgress?.(clubsCount, total)
  }

  // 3. Salvar faces de jogadores no IndexedDB
  for (const [faceId, blob] of patchPkg.playerFaces.entries()) {
    await saveCustomGraphic('face', faceId, blob)
    facesCount++
    onProgress?.(clubsCount + facesCount, total)
  }

  return {
    success: true,
    clubsImported: clubsCount,
    facesImported: facesCount,
  }
}
