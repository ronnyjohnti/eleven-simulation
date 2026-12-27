import { ref, watch, type Ref } from 'vue'
import competitionsRepo from '@/db/repositories/competitionsRepo'
import { useSaveStore } from '@/stores/useSaveStore'

/** Season id (e.g. `2026`) the managed club is currently playing. */
export function useCurrentSeasonLabel(): Ref<string> {
  const saveStore = useSaveStore()
  const label = ref('')

  watch(
    () => saveStore.currentSave?.playerClubId,
    async (clubId) => {
      const competitions = await competitionsRepo.getCurrentSeason()
      const competition =
        competitions.find((item) => clubId && item.clubIds.includes(clubId)) ?? competitions[0]
      label.value = competition?.seasonId ?? ''
    },
    { immediate: true },
  )

  return label
}
