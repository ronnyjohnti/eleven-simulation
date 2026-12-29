import { computed } from 'vue'
import type { TransferInstallment } from '@eleven/shared-types'
import {
  checkScheduleBudget,
  getTransferBudgetYears,
  type ScheduleBudgetYear,
} from '@eleven/simulation-engine'
import { useSaveStore } from '@/stores/useSaveStore'
import { useTransferStore } from '@/stores/useTransferStore'

/** The managed club's budget for signings: this year's, and later years that already have instalments. */
export function useTransferBudget() {
  const saveStore = useSaveStore()
  const transferStore = useTransferStore()

  const years = computed(() => {
    const { currentSave, playerClub } = saveStore
    if (!currentSave || !playerClub) return []
    return getTransferBudgetYears(
      playerClub,
      transferStore.obligations,
      currentSave.currentDate,
      transferStore.outlook,
    )
  })
  const currentYear = computed(() => years.value[0])
  const laterYears = computed(() => years.value.slice(1))

  function checkSchedule(schedule: TransferInstallment[]): ScheduleBudgetYear[] {
    return saveStore.playerClub
      ? checkScheduleBudget(
          saveStore.playerClub,
          transferStore.obligations,
          schedule,
          transferStore.outlook,
        )
      : []
  }

  return { currentYear, laterYears, checkSchedule }
}
