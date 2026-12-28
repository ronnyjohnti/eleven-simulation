import {
  computed,
  inject,
  onScopeDispose,
  provide,
  reactive,
  ref,
  shallowReactive,
  shallowRef,
  type ComputedRef,
  type InjectionKey,
} from 'vue'
import { LocalizedError, localized } from '@eleven/simulation-engine'
import { getDatabaseCups, type DatabaseLeagueDefinition, type ImportPayload } from '@eleven/database-schema'
import type { Club, Company, CupDefinition, Player, Venue } from '@eleven/shared-types'
import { fetchBundledDatabase } from '@/services/bundled-database'
import { prepareBase, settleBase } from '@/services/patch-base'
import { renameClub, renamePlayer } from '@/services/patch-records'
import { getCustomDatabase } from '@/services/custom-databases'
import {
  createElevenPatch,
  readElevenPatch,
  type ElevenPatchMeta,
  type FaceCredits,
} from '@/services/eleven-patch'
import {
  collectPatchGraphics,
  graphicKey,
  loadGraphicSources,
  type GraphicSources,
  type GraphicType,
} from '@/services/patch-graphics'

export type EditorClub = Club & { competitionId?: string }

/** A club that can be chosen by name, from the base or invited by a cup. */
export interface ClubOption {
  id: string
  name: string
  shortName: string
  /** Only exists for the cup that invites it. */
  isGuest: boolean
  countryCode?: string | undefined
  state?: string | undefined
  leagueId?: string | undefined
}

export type OpenPatch = ImportPayload & { clubs: Club[]; players: Player[] }

/** What the parts of the editor share. */
export interface PatchEditorContext {
  payload: OpenPatch
  players: ComputedRef<Player[]>
  venues: ComputedRef<Venue[]>
  companies: ComputedRef<Company[]>
  /** For changes made by buttons, which no field tells about. */
  touch: () => void
  /** Changes an id everywhere, with its image. Answers false when the id is taken. */
  rename: (type: GraphicType, from: string, to: string) => boolean
  leagues: ComputedRef<DatabaseLeagueDefinition[]>
  cups: ComputedRef<CupDefinition[]>
  clubs: ComputedRef<EditorClub[]>
  /** Clubs of the base and guests of the cups, by name. */
  clubOptions: ComputedRef<ClubOption[]>
  clubsById: ComputedRef<Map<string, ClubOption>>
  startDate: ComputedRef<string>
  /** Image of the open patch; the others are found by the game itself. */
  imageUrl: (type: GraphicType, id: string) => string | undefined
  setImage: (type: GraphicType, id: string, image: Blob) => void
  /** Whether the club or player has an image, wherever it comes from. */
  hasImage: (type: GraphicType, id: string) => boolean
}

const CONTEXT: InjectionKey<PatchEditorContext> = Symbol('patch editor')

export function usePatchEditorContext(): PatchEditorContext {
  const context = inject(CONTEXT)
  if (!context) throw new Error('Used outside the patch editor')
  return context
}

/** The open patch: its data, its images, and how it is opened and exported. */
export function usePatchEditor(blank: () => ImportPayload) {
  const payload = reactive<ImportPayload>(blank())
  const clubLogos = shallowReactive(new Map<string, Blob>())
  const playerFaces = shallowReactive(new Map<string, Blob>())
  const credits = shallowRef<FaceCredits>({})
  const meta = shallowRef<Partial<ElevenPatchMeta>>({})
  const sources = shallowRef<GraphicSources | null>(null)
  /** Set by the fields; adding and taking out things is noticed by comparing. */
  const hasChanges = ref(false)
  const print = () =>
    JSON.stringify([payload.database, payload.clubs?.length, payload.players?.length])
  let saved = print()
  const mayBeLost = () => hasChanges.value || print() !== saved
  function markSaved() {
    hasChanges.value = false
    saved = print()
  }

  const imagesOf = (type: GraphicType) => (type === 'club' ? clubLogos : playerFaces)

  let request: Promise<GraphicSources> | null = null
  /** The installed images may change while the editor is closed, so each visit looks again. */
  function graphicSources(): Promise<GraphicSources> {
    request ??= loadGraphicSources().catch((cause: unknown) => {
      request = null
      throw cause
    })
    return request.then((found) => (sources.value = found))
  }

  const urls = new Map<Blob, string>()
  function imageUrl(type: GraphicType, id: string): string | undefined {
    const image = imagesOf(type).get(graphicKey(type, id))
    if (!image) return undefined
    const known = urls.get(image)
    if (known) return known
    const url = URL.createObjectURL(image)
    urls.set(image, url)
    return url
  }
  function releaseUrls() {
    for (const url of urls.values()) URL.revokeObjectURL(url)
    urls.clear()
  }
  onScopeDispose(releaseUrls)

  function open(
    data: ImportPayload,
    images: {
      clubLogos?: Map<string, Blob>
      playerFaces?: Map<string, Blob>
      credits?: FaceCredits
      meta?: Partial<ElevenPatchMeta>
    } = {},
  ) {
    if (!Array.isArray(data?.database?.leagues)) {
      throw new LocalizedError(localized('errors.databaseWithoutLeagues'), 'Database without leagues')
    }
    payload.version = data.version ?? '1.0.0'
    payload.database = { ...data.database, cups: getDatabaseCups(data.database) }
    payload.clubs = data.clubs ?? []
    payload.players = data.players ?? []
    payload.competitions = data.competitions ?? []
    prepareBase(payload)

    releaseUrls()
    clubLogos.clear()
    playerFaces.clear()
    for (const [id, image] of images.clubLogos ?? []) clubLogos.set(graphicKey('club', id), image)
    for (const [id, image] of images.playerFaces ?? []) {
      playerFaces.set(graphicKey('face', id), image)
    }
    credits.value = images.credits ?? {}
    meta.value = images.meta ?? {}
    markSaved()
  }

  async function openBundled() {
    // A copy, because the editor changes it
    open(structuredClone(await fetchBundledDatabase()))
  }

  async function openInstalled(id: string) {
    const base = await getCustomDatabase(id)
    if (!base) throw new LocalizedError(localized('errors.databaseWithoutLeagues'), 'No such base')
    const { definition, ...content } = base
    open({ version: '1.0.0', database: definition, ...content })
  }

  async function openFile(file: File, onProgress?: (percent: number) => void) {
    if (/\.(elevenpatch|zip)$/i.test(file.name)) {
      const { database, ...images } = await readElevenPatch(file, onProgress)
      return open(database, images)
    }
    let data: ImportPayload
    try {
      data = JSON.parse(await file.text())
    } catch {
      throw new LocalizedError(localized('errors.invalidJson'), 'Invalid JSON')
    }
    return open(data)
  }

  function toJson(): Blob {
    settleBase(payload)
    return new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' })
  }

  async function toPatch(fallbackName: string, onProgress: (done: number, total: number) => void) {
    settleBase(payload)
    const clubs = payload.clubs ?? []
    const guests = (payload.database?.cups ?? []).flatMap(({ guestClubs = [] }) => guestClubs)
    const images = await collectPatchGraphics(
      { clubLogos, playerFaces, credits: credits.value },
      {
        club: [...clubs, ...guests].map(({ id }) => id),
        face: (payload.players ?? []).map(({ id }) => id),
      },
      await graphicSources(),
      onProgress,
    )
    const { description } = payload.database ?? {}
    const file = await createElevenPatch({
      meta: {
        ...meta.value,
        version: payload.version,
        name: payload.database?.name || fallbackName,
        ...(description ? { description } : {}),
        createdAt: new Date().toISOString(),
      },
      database: payload,
      ...images,
    })
    return { file, clubs: images.clubLogos.size, faces: images.playerFaces.size }
  }

  const clubsById = computed(() => {
    const guests = (payload.database?.cups ?? []).flatMap(({ guestClubs = [], country }) =>
      guestClubs.map((club) => ({ ...club, countryCode: country })),
    )
    // A club of the base wins over a guest of the same id, as in the career
    return new Map<string, ClubOption>(
      [
        ...guests.map((club) => ({ ...club, isGuest: true, leagueId: undefined })),
        ...((payload.clubs ?? []) as EditorClub[]).map((club) => ({
          ...club,
          isGuest: false,
          leagueId: club.competitionId,
        })),
      ].map(({ id, name, shortName, isGuest, countryCode, state, leagueId }) => [
        id,
        { id, name, shortName, isGuest, countryCode, state, leagueId },
      ]),
    )
  })

  function rename(type: GraphicType, from: string, to: string): boolean {
    const change = type === 'club' ? renameClub : renamePlayer
    if (!change(payload, from, to)) return false
    const images = imagesOf(type)
    const image = images.get(graphicKey(type, from))
    if (image) {
      images.set(graphicKey(type, to), image)
      images.delete(graphicKey(type, from))
    }
    hasChanges.value = true
    return true
  }

  const context: PatchEditorContext = {
    payload: payload as OpenPatch,
    players: computed(() => (payload.players ?? []) as Player[]),
    venues: computed(() => payload.database?.stadiums ?? []),
    companies: computed(() => payload.database?.companies ?? []),
    touch: () => (hasChanges.value = true),
    rename,
    leagues: computed(() => payload.database?.leagues ?? []),
    cups: computed(() => payload.database?.cups ?? []),
    clubs: computed(() => (payload.clubs ?? []) as EditorClub[]),
    clubsById,
    clubOptions: computed(() =>
      [...clubsById.value.values()].sort((a, b) => a.name.localeCompare(b.name)),
    ),
    startDate: computed(() => payload.database?.startDate ?? ''),
    imageUrl,
    setImage(type, id, image) {
      imagesOf(type).set(graphicKey(type, id), image)
      hasChanges.value = true
    },
    hasImage(type, id) {
      const key = graphicKey(type, id)
      return (
        imagesOf(type).has(key) ||
        Boolean(sources.value?.installed[type].has(key) || sources.value?.bundled[type].has(key))
      )
    },
  }
  provide(CONTEXT, context)

  /** Clubs and players that have an image, which are the ones an export takes. */
  const countImages = () =>
    context.clubOptions.value.filter(({ id }) => context.hasImage('club', id)).length +
    (payload.players ?? []).filter(({ id }) => context.hasImage('face', id)).length

  return {
    payload: payload as OpenPatch,
    clubLogos,
    playerFaces,
    hasChanges,
    mayBeLost,
    markSaved,
    graphicSources,
    countImages,
    openBundled,
    openInstalled,
    openFile,
    toJson,
    toPatch,
  }
}
