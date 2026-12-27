import { defineStore } from 'pinia'
import { computed, ref, toRaw } from 'vue'
import type { StaffMember } from '@eleven/shared-types'
import {
  LocalizedError,
  getStaffEffects,
  getStaffRenewal,
  getStaffWages,
  localized,
  payStaffSeverance,
} from '@eleven/simulation-engine'
import { useActiveDb } from '@/composables/useActiveDb'
import type { SaveDatabase, StoredStaffMember } from '@/db/saveDatabase'
import { useSaveStore } from './useSaveStore'

function getDb(): SaveDatabase {
  const { activeDb } = useActiveDb()
  if (!activeDb.value) throw new Error('No active save is available')
  return activeDb.value as SaveDatabase
}

/** Staff of the managed club, and what they bring to it. */
export const useStaffStore = defineStore('staff', () => {
  const saveStore = useSaveStore()
  const staff = ref<StoredStaffMember[]>([])
  const effects = computed(() => getStaffEffects(staff.value))
  const wages = computed(() => getStaffWages(staff.value))

  function career() {
    if (!saveStore.currentSave) throw new Error('No active save is available')
    const { playerClubId, currentDate } = saveStore.currentSave
    return { clubId: playerClubId, date: currentDate }
  }

  async function loadStaff(): Promise<void> {
    staff.value = await getDb().staff.where('clubId').equals(career().clubId).toArray()
  }

  async function hire(candidate: StaffMember): Promise<void> {
    const db = getDb()
    const { clubId } = career()
    const { attributes, ...member } = toRaw(candidate)
    await db.transaction('rw', db.staff, async () => {
      const colleagues = await db.staff.where('clubId').equals(clubId).toArray()
      if (colleagues.some(({ role }) => role === member.role)) {
        throw new LocalizedError(localized('errors.roleTaken'))
      }
      await db.staff.put({ ...member, attributes: { ...attributes }, clubId })
    })
    await loadStaff()
  }

  async function renew(member: StaffMember): Promise<void> {
    await getDb().staff.update(member.id, getStaffRenewal(member))
    await loadStaff()
  }

  /** Whoever leaves before the end of the contract is paid for it. */
  async function dismiss(member: StaffMember): Promise<void> {
    const db = getDb()
    const { clubId, date } = career()
    const updatedClub = await db.transaction('rw', [db.staff, db.clubs], async () => {
      const club = await db.clubs.get(clubId)
      if (!club) throw new Error(`Club "${clubId}" was not found`)
      const updated = payStaffSeverance(club, member, date)
      await db.clubs.put(updated)
      await db.staff.delete(member.id)
      return updated
    })
    if (saveStore.playerClub?.id === clubId) saveStore.playerClub = updatedClub
    await loadStaff()
  }

  return { staff, effects, wages, loadStaff, hire, renew, dismiss }
})
