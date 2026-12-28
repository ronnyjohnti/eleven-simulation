import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { useSaveStore } from './useSaveStore'

/** What a first career goes through, in this order. All but the last one are screens to open. */
export const GUIDE_STEPS = [
  { id: 'squad', icon: 'groups' },
  { id: 'tactics', icon: 'schema' },
  { id: 'training', icon: 'fitness_center' },
  { id: 'transfers', icon: 'swap_horiz' },
  { id: 'calendar', icon: 'calendar_month' },
  { id: 'finances', icon: 'payments' },
  { id: 'advance', icon: 'play_arrow' },
] as const

const STORAGE_KEY = 'eleven:guide'

interface GuideState {
  /** Without a choice, it shows only in the first season of the first career. */
  shown?: boolean
  done: string[]
}

function readState(): GuideState {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}') as Partial<GuideState>
    return { ...saved, done: Array.isArray(saved.done) ? saved.done : [] }
  } catch {
    return { done: [] }
  }
}

export const useGuideStore = defineStore('guide', () => {
  const saveStore = useSaveStore()
  const state = ref<GuideState>(readState())

  const isFirstCareer = computed(
    () => saveStore.saves.length <= 1 && saveStore.currentSave?.seasons.length === 0,
  )
  const isShown = computed(() => state.value.shown ?? isFirstCareer.value)
  const doneCount = computed(
    () => GUIDE_STEPS.filter(({ id }) => state.value.done.includes(id)).length,
  )

  function save(changes: Partial<GuideState>): void {
    state.value = { ...state.value, ...changes }
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state.value))
  }

  const isDone = (id: string) => state.value.done.includes(id)

  function complete(id: string): void {
    if (!isShown.value || isDone(id) || !GUIDE_STEPS.some((step) => step.id === id)) return
    save({ done: [...state.value.done, id] })
  }

  /** Brought back by the manager, it begins again. */
  function setShown(shown: boolean): void {
    save({ shown, ...(shown ? { done: [] } : {}) })
  }

  return { isShown, doneCount, isDone, complete, setShown }
})
