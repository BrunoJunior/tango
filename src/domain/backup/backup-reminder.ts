import { studyDay } from '../card/study-day.ts'

/** Study days after an export when home reminds to export again (D137). */
const BACKUP_REMINDER_DAYS = 7
const DAY_MS = 86_400_000

/**
 * Whether home should remind to export a backup: never exported, or 7 study days since the last
 * export. An export on a later study day than `now` (the clock went back) is due too: a wrong date
 * must not silence the reminder (D137).
 */
export function isBackupDue(lastExport: Date | null, now: Date): boolean {
  if (lastExport === null) return true
  // Study days parse as UTC midnights: always whole days apart, whatever DST did.
  const days = (Date.parse(studyDay(now)) - Date.parse(studyDay(lastExport))) / DAY_MS
  return days >= BACKUP_REMINDER_DAYS || days < 0
}
