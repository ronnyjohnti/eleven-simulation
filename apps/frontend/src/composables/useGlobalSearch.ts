import { computed, ref, shallowRef } from 'vue'
import type { Club, Competition, Player } from '@eleven/shared-types'
import { baseCompetitionId } from '@eleven/simulation-engine'
import clubsRepo from '@/db/repositories/clubsRepo'
import competitionsRepo from '@/db/repositories/competitionsRepo'
import playersRepo from '@/db/repositories/playersRepo'
import { useSaveStore } from '@/stores/useSaveStore'
import { MIN_SEARCH_LENGTH, searchEntries, searchEntry, type SearchEntry } from '@/utils/globalSearch'

export type SearchHit =
  | { kind: 'clubs'; id: string; club: Club }
  | { kind: 'players'; id: string; player: Player; clubName: string }
  | { kind: 'competitions'; id: string; competition: Competition }

const LIMITS = { clubs: 5, players: 10, competitions: 5 }

interface World {
  saveId: string
  clubs: SearchEntry<Club>[]
  clubNames: Map<string, string>
  competitions: SearchEntry<Competition>[]
  players: SearchEntry<Player>[]
}
/** Kept between two searches, so that the second one answers while everything is read again. */
const world = shallowRef<World>()

/** Clubs, players and competitions of the career, found by name. */
export function useGlobalSearch() {
  const saveStore = useSaveStore()
  const search = ref('')
  const isLoading = ref(false)

  async function load() {
    const saveId = saveStore.currentSave?.id ?? ''
    if (world.value?.saveId !== saveId) world.value = undefined
    isLoading.value = true
    try {
      const reading = playersRepo.getAll()
      const [clubs, competitions] = await Promise.all([
        clubsRepo.getAll(),
        competitionsRepo.getCurrentSeason(),
      ])
      const base = {
        saveId,
        clubNames: new Map(clubs.map(({ id, name }) => [id, name])),
        clubs: clubs.map((club) => searchEntry(club, [club.name, club.shortName], club.reputation)),
        competitions: competitions.map((item) =>
          // The ones that the club plays come first
          searchEntry(
            item,
            [item.name],
            Number(item.clubIds.includes(saveStore.currentSave?.playerClubId ?? '')),
          ),
        ),
      }
      world.value = { ...base, players: world.value?.players ?? [] }
      const players = await reading
      world.value = {
        ...base,
        players: players.map((player) =>
          searchEntry(player, [player.name, player.displayName], player.retired ? -1 : player.value),
        ),
      }
    } finally {
      isLoading.value = false
    }
  }

  const hits = computed<SearchHit[]>(() => {
    const { value } = world
    if (!value) return []
    return [
      ...searchEntries(value.clubs, search.value, LIMITS.clubs).map(
        (club): SearchHit => ({ kind: 'clubs', id: club.id, club }),
      ),
      ...searchEntries(value.players, search.value, LIMITS.players).map(
        (player): SearchHit => ({
          kind: 'players',
          id: player.id,
          player,
          clubName: value.clubNames.get(player.clubId ?? '') ?? '',
        }),
      ),
      ...searchEntries(value.competitions, search.value, LIMITS.competitions).map(
        (competition): SearchHit => ({
          kind: 'competitions',
          id: baseCompetitionId(competition.id),
          competition,
        }),
      ),
    ]
  })
  const isTooShort = computed(() => search.value.trim().length < MIN_SEARCH_LENGTH)

  return { search, hits, isLoading, isTooShort, load }
}
