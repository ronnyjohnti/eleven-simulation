import type { Venue } from '@eleven/shared-types'
import { useActiveDb } from '@/composables/useActiveDb'
import type { SaveDatabase } from '../saveDatabase'

const venuesRepo = {
  async getAll(): Promise<Venue[]> {
    const db = useActiveDb().activeDb.value as SaveDatabase | null
    return db ? db.venues.toArray() : []
  },
}

export default venuesRepo
