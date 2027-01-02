import { liveQuery } from 'dexie'
import { ref, watch, type Ref } from 'vue'
import { useActiveDb } from '@/composables/useActiveDb'

/** The messages still to be read, which follows the database whoever reads or receives them. */
export function useUnreadCount(clubId: () => string | undefined): Ref<number> {
  const { activeDb } = useActiveDb()
  const count = ref(0)
  watch(
    [activeDb, clubId],
    ([db, id], _previous, onCleanup) => {
      count.value = 0
      if (!db || !id) return
      const subscription = liveQuery(() =>
        db.inbox_messages
          .where('clubId')
          .equals(id)
          .filter(({ read }) => !read)
          .count(),
      ).subscribe({
        next: (unread) => (count.value = unread),
        error: (cause) => console.error('The unread messages could not be counted', cause),
      })
      onCleanup(() => subscription.unsubscribe())
    },
    { immediate: true },
  )
  return count
}
