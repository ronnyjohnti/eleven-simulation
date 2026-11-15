import { defineStore } from 'pinia'
import { computed, ref } from 'vue'

export type MatchDuration = 'very-fast' | 'fast' | 'normal' | 'slow'

const STORAGE_KEY = 'eleven:match-duration'
const DURATION_INTERVALS: Record<MatchDuration, number> = {
  'very-fast': 25,
  fast: 100,
  normal: 500,
  slow: 1000,
}
const VALID_DURATIONS = Object.keys(DURATION_INTERVALS) as MatchDuration[]

function readDuration(): MatchDuration {
  const saved = localStorage.getItem(STORAGE_KEY)
  return saved && VALID_DURATIONS.includes(saved as MatchDuration)
    ? (saved as MatchDuration)
    : 'normal'
}

export const useMatchSettingsStore = defineStore('matchSettings', () => {
  const duration = ref<MatchDuration>(readDuration())
  const minuteInterval = computed(() => DURATION_INTERVALS[duration.value])

  function setDuration(value: MatchDuration): void {
    if (!VALID_DURATIONS.includes(value)) return
    duration.value = value
    localStorage.setItem(STORAGE_KEY, value)
  }

  return { duration, minuteInterval, setDuration }
})
