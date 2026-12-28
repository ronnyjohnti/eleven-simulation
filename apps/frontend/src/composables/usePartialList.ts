import { computed, ref, watch, type ComputedRef, type Ref } from 'vue'

const PAGE = 50

export interface PartialList<Item = unknown> {
  items: ComputedRef<Item[]>
  total: ComputedRef<number>
  hidden: ComputedRef<number>
  more: () => void
}

/** The beginning of a long list, which grows on request and starts again with other filters. */
export function usePartialList<Item>(all: Ref<Item[]>, reset?: () => unknown): PartialList<Item> {
  const limit = ref(PAGE)
  watch(reset ?? (() => all.value.length), () => (limit.value = PAGE), { deep: Boolean(reset) })
  return {
    items: computed(() => all.value.slice(0, limit.value)),
    total: computed(() => all.value.length),
    hidden: computed(() => Math.max(0, all.value.length - limit.value)),
    more: () => (limit.value += PAGE),
  }
}
