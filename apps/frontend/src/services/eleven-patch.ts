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

  // Pasta de gráficos
  const graphicsFolder = zip.folder('graphics')
  if (graphicsFolder) {
    const clubsFolder = graphicsFolder.folder('clubs')
    const facesFolder = graphicsFolder.folder('faces')

    if (clubsFolder && patchData.clubLogos) {
      for (const [clubId, blob] of patchData.clubLogos.entries()) {
        const ext = blob.type.includes('jpeg') || blob.type.includes('jpg') ? 'jpg' : 'png'
        clubsFolder.file(`${clubId}.${ext}`, blob)
      }
    }

    if (facesFolder && patchData.playerFaces) {
      for (const [faceId, blob] of patchData.playerFaces.entries()) {
        const cleanId = faceId.startsWith('fm_') ? faceId.slice(3) : faceId
        const ext = blob.type.includes('jpeg') || blob.type.includes('jpg') ? 'jpg' : 'png'
        facesFolder.file(`face_${cleanId}.${ext}`, blob)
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
  onProgress?: (status: string, percent: number) => void,
): Promise<ElevenPatchPackage> {
  onProgress?.('Lendo arquivo...', 10)
  const zip = await JSZip.loadAsync(file)

  let meta: ElevenPatchMeta = {
    version: '1.0.0',
    name: 'Patch Sem Nome',
  }

  if (zip.file('patch.json')) {
    const metaStr = await zip.file('patch.json')!.async('string')
    try {
      meta = JSON.parse(metaStr)
    } catch {
      // Usa fallback
    }
  }

  onProgress?.('Lendo base de dados...', 30)
  let database: ImportPayload = { version: '1.0.0' }
  const dbFile = zip.file('database.json') || zip.file('patch-data.json')
  if (dbFile) {
    const dbStr = await dbFile.async('string')
    database = JSON.parse(dbStr)
  } else {
    throw new Error('O arquivo .elevenpatch não contém database.json')
  }

  const clubLogos = new Map<string, Blob>()
  const playerFaces = new Map<string, Blob>()

  onProgress?.('Extraindo imagens...', 50)
  const imageFiles: Array<{ path: string; file: JSZip.JSZipObject }> = []

  zip.forEach((relativePath, zipEntry) => {
    if (!zipEntry.dir && (relativePath.startsWith('graphics/') || relativePath.startsWith('clubs/') || relativePath.startsWith('faces/'))) {
      imageFiles.push({ path: relativePath, file: zipEntry })
    }
  })

  let count = 0
  for (const item of imageFiles) {
    const blob = await item.file.async('blob')
    const filename = item.path.split('/').pop() || ''
    const baseName = filename.replace(/\.[^/.]+$/, '')

    if (item.path.includes('/clubs/') || item.path.startsWith('clubs/')) {
      clubLogos.set(baseName.toLowerCase(), blob)
    } else if (item.path.includes('/faces/') || item.path.startsWith('faces/')) {
      // face_319221 -> 319221
      const cleanKey = baseName.replace(/^face_/, '').toLowerCase()
      playerFaces.set(cleanKey, blob)
    }
    count++
    onProgress?.(`Extraindo imagem ${count}/${imageFiles.length}`, 50 + Math.floor((count / (imageFiles.length || 1)) * 40))
  }

  onProgress?.('Finalizado', 100)
  return {
    meta,
    database,
    clubLogos,
    playerFaces,
  }
}

/**
 * Importa um pacote .elevenpatch instalando a database e os gráficos no IndexedDB
 */
export async function installElevenPatch(
  patchPkg: ElevenPatchPackage,
  onProgress?: (status: string, current: number, total: number) => void,
): Promise<{ success: boolean; clubsImported: number; facesImported: number }> {
  // 1. Salvar database no armazenamento customizado de databases
  if (patchPkg.database.database) {
    saveCustomDatabaseFromImport(patchPkg.database)
  }

  let clubsCount = 0
  let facesCount = 0
  const total = patchPkg.clubLogos.size + patchPkg.playerFaces.size

  // 2. Salvar escudos de clubes no IndexedDB
  for (const [clubId, blob] of patchPkg.clubLogos.entries()) {
    await saveCustomGraphic('club', clubId, blob)
    clubsCount++
    onProgress?.('Salvando escudos...', clubsCount, total)
  }

  // 3. Salvar faces de jogadores no IndexedDB
  for (const [faceId, blob] of patchPkg.playerFaces.entries()) {
    await saveCustomGraphic('face', faceId, blob)
    facesCount++
    onProgress?.('Salvando faces...', clubsCount + facesCount, total)
  }

  return {
    success: true,
    clubsImported: clubsCount,
    facesImported: facesCount,
  }
}
