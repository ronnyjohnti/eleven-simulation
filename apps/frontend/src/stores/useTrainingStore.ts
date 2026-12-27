import { defineStore } from 'pinia'
import { ref } from 'vue'
import { LocalizedError, localized } from '@eleven/simulation-engine'
import type { TrainingPlan, TrainingFocus, TrainingSession } from '@eleven/simulation-engine'
import type Dexie from 'dexie'
import type { Table } from 'dexie'
import { useActiveDb } from '@/composables/useActiveDb'
import { useSaveStore } from '@/stores/useSaveStore'

type StoredTrainingPlan = TrainingPlan & { id: string }
type SaveDatabase = Dexie & {
  training_plans: Table<StoredTrainingPlan, string>
}

export const useTrainingStore = defineStore('training', () => {
  const currentPlan = ref<TrainingPlan | null>(null)
  const isLoading = ref(false)
  const error = ref('')
  const { activeDb } = useActiveDb()

  function planId(): string {
    const clubId = useSaveStore().currentSave?.playerClubId
    if (!clubId) throw new Error('No active club is available for training')
    return clubId
  }

  async function loadCurrentPlan(): Promise<void> {
    isLoading.value = true
    error.value = ''
    try {
      const db = activeDb.value as SaveDatabase | null
      if (!db) throw new Error('No active save is available')
      const id = planId()
      const saved = await db.training_plans.get(id)
      const defaultSessions: TrainingSession[] = [
        { focus: 'physical', intensity: 50 },
        { focus: 'technical', intensity: 50 },
      ]
      currentPlan.value = saved
        ? {
            focus: saved.focus,
            intensity: saved.intensity ?? 50,
            clubId: id,
            sessions:
              saved.sessions && saved.sessions.length > 0
                ? saved.sessions
                : [{ focus: saved.focus, intensity: saved.intensity ?? 50 }],
          }
        : { focus: 'physical', intensity: 50, clubId: id, sessions: defaultSessions }
    } finally {
      isLoading.value = false
    }
  }

  async function savePlan(plan: TrainingPlan): Promise<void> {
    const db = activeDb.value as SaveDatabase | null
    if (!db) throw new Error('No active save is available')
    const id = planId()
    const savedPlan: StoredTrainingPlan = {
      id,
      clubId: id,
      weekId: 'recurring',
      focus: plan.focus,
      intensity: plan.intensity ?? 50,
      sessions: (plan.sessions ?? [{ focus: plan.focus, intensity: plan.intensity ?? 50 }]).map(
        (s) => ({ focus: s.focus, intensity: s.intensity }),
      ),
    }
    await db.training_plans.put(savedPlan)
    currentPlan.value = { ...savedPlan }
    error.value = ''
  }

  async function setFocus(focus: TrainingFocus): Promise<void> {
    const intensity = currentPlan.value?.intensity ?? 50
    await savePlan({
      ...currentPlan.value,
      focus,
      intensity,
      sessions: [{ focus, intensity }],
    })
  }

  async function setIntensity(intensity: number): Promise<void> {
    if (!Number.isInteger(intensity) || intensity < 0 || intensity > 100) {
      throw new Error('Training intensity must be between 0 and 100')
    }
    const focus = currentPlan.value?.focus ?? 'physical'
    await savePlan({
      ...currentPlan.value,
      focus,
      intensity,
      sessions: [{ focus, intensity }],
    })
  }

  async function setSessions(sessions: TrainingSession[]): Promise<void> {
    if (!sessions || sessions.length === 0) {
      throw new LocalizedError(localized('errors.noTraining'))
    }
    const primary = sessions[0]!
    await savePlan({
      ...currentPlan.value,
      focus: primary.focus,
      intensity: primary.intensity,
      sessions,
    })
  }

  return { currentPlan, isLoading, error, loadCurrentPlan, setFocus, setIntensity, setSessions }
})
