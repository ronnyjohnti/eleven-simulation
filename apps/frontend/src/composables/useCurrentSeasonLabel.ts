import { ref, watch, type Ref } from 'vue'
import { seasonLabel } from '@eleven/simulation-engine'
import competitionsRepo from '@/db/repositories/competitionsRepo'
import { useSaveStore } from '@/stores/useSaveStore'

/** Season the managed club is currently playing in its league: `2026`, or `2025/26`. */
export function useCurrentSeasonLabel(): Ref<string> {
  const saveStore = useSaveStore()
  const label = ref('')

  watch(
    [() => saveStore.currentSave?.playerClubId, () => saveStore.currentSave?.seasons.length],
    async ([clubId]) => {
      const competitions = await competitionsRepo.getCurrentSeason()
      const competition =
        competitions.find(
          (item) => item.type === 'league' && clubId && item.clubIds.includes(clubId),
        ) ?? competitions[0]
      label.value = competition ? seasonLabel(competition) : ''
    },
    { immediate: true },
  )

  return label
}
