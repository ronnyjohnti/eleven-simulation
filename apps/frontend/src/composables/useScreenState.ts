import { ref, type Ref } from 'vue'

const states = new Map<string, Ref<unknown>>()

/**
 * What the manager chose in a screen, such as filters and order, which is still there when he comes
 * back to it. It lasts until the career is closed.
 */
export function useScreenState<T>(key: string, initial: () => T): Ref<T> {
  const known = states.get(key)
  if (known) return known as Ref<T>
  const state = ref(initial()) as Ref<T>
  states.set(key, state)
  return state
}

export function forgetScreenStates(): void {
  states.clear()
}
