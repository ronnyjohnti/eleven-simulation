import { computed, shallowRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import type { Competition } from '@eleven/shared-types'
import { transferWindowOfClubs } from '@eleven/simulation-engine'
import competitionsRepo from '@/db/repositories/competitionsRepo'
import { useSaveStore } from '@/stores/useSaveStore'
import { formatGameDate } from '@/utils/gameText'

/** Whether the managed club may register players today, and until when. */
export function useTransferWindow() {
  const { t } = useI18n()
  const saveStore = useSaveStore()
  const competitions = shallowRef<Competition[]>([])

  watch(
    [() => saveStore.currentSave?.currentDate, () => saveStore.playerClub?.id],
    async ([date]) => {
      if (date) competitions.value = await competitionsRepo.getCurrentSeason()
    },
    { immediate: true },
  )

  const status = computed(() => {
    const club = saveStore.playerClub
    const date = saveStore.currentSave?.currentDate
    return club && date && competitions.value.length > 0
      ? transferWindowOfClubs(competitions.value, date)(club)
      : null
  })
  const isOpen = computed(() => status.value?.isOpen ?? false)
  const label = computed(() =>
    t(isOpen.value ? 'transfers.windowOpen' : 'transfers.windowClosed'),
  )
  const change = computed(() =>
    status.value
      ? t(isOpen.value ? 'transfers.windowCloses' : 'transfers.windowOpens', {
          date: formatGameDate(status.value.changesOn),
        })
      : '',
  )
  return { status, isOpen, label, change }
}
