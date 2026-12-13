// In localStorage, out of the database and of the backup format: a restore never brings it back (D137).
const LAST_EXPORT_KEY = 'tango.lastExport'

/**
 * Date of the last backup export; null when none is stored or it is unreadable. Throws when
 * localStorage is unavailable (blocked storage).
 */
export function loadLastExport(): Date | null {
  const stored = localStorage.getItem(LAST_EXPORT_KEY)
  const date = stored === null ? null : new Date(stored)
  return date && !Number.isNaN(date.getTime()) ? date : null
}

/** Throws when localStorage is unavailable or full. */
export function saveLastExport(at: Date): void {
  localStorage.setItem(LAST_EXPORT_KEY, at.toISOString())
}
