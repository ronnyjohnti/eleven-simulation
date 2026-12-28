import type { Save } from '@eleven/shared-types'
import { advanceDateByDaysUtc } from '@eleven/simulation-engine'

const WEEKS_BETWEEN_BACKUPS = 26
const WEEKS_TO_REMIND_LATER = 6

/** Day of the career for the next reminder, counted from the last export or the beginning. */
export const nextBackupReminder = (gameDate: string): string =>
  advanceDateByDaysUtc(gameDate, WEEKS_BETWEEN_BACKUPS * 7)

export const postponedBackupReminder = (gameDate: string): string =>
  advanceDateByDaysUtc(gameDate, WEEKS_TO_REMIND_LATER * 7)

/** Careers from before the reminder were never exported, as far as the game knows. */
export function needsBackup({ backupReminderOn, currentDate }: Save): boolean {
  return !backupReminderOn || Date.parse(currentDate) >= Date.parse(backupReminderOn)
}
