import { LocalizedError, localized } from '@eleven/simulation-engine'
import type { FaceCredits } from './eleven-patch'
import { getCustomGraphicBlob, listCustomGraphicKeys } from './custom-graphics'

export type GraphicType = 'club' | 'face'

/** Name by which an image is kept: the id, without the prefix of the FM numbering. */
export function graphicKey(type: GraphicType, id: string): string {
  const key = id.toLowerCase().trim()
  return type === 'face' ? key.replace(/^fm_/, '') : key
}

/** Id that the file of an image stands for: `flamengo.png`, `face_319221.png`, `tm_102017.jpg`. */
export function graphicKeyOfFile(type: GraphicType, fileName: string): string {
  const name = fileName.replace(/\.[^/.]+$/, '')
  return graphicKey(type, type === 'face' ? name.replace(/^face_/i, '') : name)
}

/** Where to find the images that the edited patch does not bring itself. */
export interface GraphicSources {
  /** Installed in this browser by an imported patch. */
  installed: Record<GraphicType, Set<string>>
  /** Address of the ones that come with the game. */
  bundled: Record<GraphicType, Map<string, string>>
}

export async function loadGraphicSources(): Promise<GraphicSources> {
  const [{ default: files }, club, face] = await Promise.all([
    import('virtual:bundled-graphics'),
    listCustomGraphicKeys('club'),
    listCustomGraphicKeys('face'),
  ])
  return {
    installed: { club, face },
    bundled: {
      club: new Map(files.clubs.map((name) => [graphicKeyOfFile('club', name), `/clubs/${name}`])),
      face: new Map(files.faces.map((name) => [graphicKeyOfFile('face', name), `/faces/${name}`])),
    },
  }
}

export interface PatchGraphics {
  clubLogos: Map<string, Blob>
  playerFaces: Map<string, Blob>
  credits: FaceCredits
}

const DOWNLOADS_AT_ONCE = 12
const CREDITS_URL = '/faces/CREDITS.json'

async function fetchImage(url: string): Promise<Blob> {
  const response = await fetch(url)
  const blob = await response.blob()
  // A server may answer with a page when the file does not exist
  if (response.ok && blob.type.startsWith('image/')) return blob
  throw new LocalizedError(localized('errors.patchImage', { file: url }), `No image at ${url}`)
}

async function bundledCredits(faceKeys: Set<string>): Promise<FaceCredits> {
  if (faceKeys.size === 0) return {}
  const response = await fetch(CREDITS_URL)
  if (!response.ok) return {}
  const credits = (await response.json()) as FaceCredits
  return Object.fromEntries(
    Object.entries(credits).filter(([id]) => faceKeys.has(graphicKeyOfFile('face', id))),
  )
}

/**
 * Every image a base needs to look the same in another computer: the ones of the patch, then the
 * installed ones, then the ones of the game. An image that cannot be read stops the export, since
 * the file would seem complete.
 */
export async function collectPatchGraphics(
  own: PatchGraphics,
  ids: Record<GraphicType, string[]>,
  sources: GraphicSources,
  onProgress?: (done: number, total: number) => void,
): Promise<PatchGraphics> {
  const images = { club: new Map(own.clubLogos), face: new Map(own.playerFaces) }
  const missing = (['club', 'face'] as const).flatMap((type) =>
    [...new Set(ids[type].map((id) => graphicKey(type, id)))]
      .filter((key) => !images[type].has(key))
      .filter((key) => sources.installed[type].has(key) || sources.bundled[type].has(key))
      .map((key) => ({ type, key })),
  )
  const facesOfTheGame = new Set<string>()
  let next = 0
  let done = 0

  async function worker() {
    for (let item = missing[next++]; item; item = missing[next++]) {
      const { type, key } = item
      let blob = sources.installed[type].has(key) ? await getCustomGraphicBlob(type, key) : null
      const url = sources.bundled[type].get(key)
      if (!blob && url) {
        blob = await fetchImage(url)
        if (type === 'face') facesOfTheGame.add(key)
      }
      if (blob) images[type].set(key, blob)
      done++
      onProgress?.(done, missing.length)
    }
  }
  try {
    await Promise.all(Array.from({ length: DOWNLOADS_AT_ONCE }, worker))
  } finally {
    next = missing.length // After a failure the others stop too
  }

  return {
    clubLogos: images.club,
    playerFaces: images.face,
    credits: { ...(await bundledCredits(facesOfTheGame)), ...own.credits },
  }
}
