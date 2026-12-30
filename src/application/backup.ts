import {
  BACKUP_MAX_BYTES,
  backupFileName,
  parseBackup,
  serializeBackup,
  type RestoredData,
} from '../domain/backup/backup.ts'
import { isBackupDue } from '../domain/backup/backup-reminder.ts'
import { hasUserData, loadUserData, replaceUserData } from '../infrastructure/database.ts'
import { DecompressedTooLargeError, gzip, readMaybeGzippedText } from '../infrastructure/gzip.ts'
import { loadLastExport, saveLastExport } from '../infrastructure/last-export.ts'
import { InvalidFileError, parseImportedFile } from './imported-file.ts'

export { BACKUP_MAX_BYTES } from '../domain/backup/backup.ts'

export interface BackupFile {
  readonly name: string
  readonly content: Blob
}

/** Every user table in a gzip compressed JSON file; reference data is never exported (D20, D146). */
export async function exportBackup(now: Date): Promise<BackupFile> {
  return {
    name: backupFileName(now),
    content: await gzip(serializeBackup(await loadUserData(), now)),
  }
}

/**
 * Remembers a successful export for the home reminder (D137). Never throws: the file is already
 * saved, and blocked storage only leaves the reminder as it was.
 */
export function recordExport(now: Date): void {
  try {
    saveLastExport(now)
  } catch (cause) {
    console.error(cause)
  }
}

export interface BackupReminder {
  /** Null when never exported. */
  readonly lastExport: Date | null
}

/**
 * The home reminder to export a backup; null when not due, or with no user data to lose (D45,
 * D137). Throws when localStorage is unavailable: home then shows no reminder.
 */
export async function loadBackupReminder(now: Date): Promise<BackupReminder | null> {
  const lastExport = loadLastExport()
  if (!isBackupDue(lastExport, now) || !(await hasUserData())) return null
  return { lastExport }
}

/**
 * Restores a backup, gzip compressed or plain JSON. The file is checked in full before anything is
 * asked or written; stored data is replaced only if `confirmOverwrite` agrees (D45). Null when
 * declined.
 */
export async function importBackup(
  file: Blob,
  confirmOverwrite: () => boolean,
): Promise<RestoredData | null> {
  const userData = parseImportedFile(await readBackupText(file), parseBackup)
  if ((await hasUserData()) && !confirmOverwrite()) return null
  await replaceUserData(userData)
  return userData
}

async function readBackupText(file: Blob): Promise<string> {
  try {
    return await readMaybeGzippedText(file, BACKUP_MAX_BYTES)
  } catch (error) {
    if (error instanceof DecompressedTooLargeError) {
      throw new InvalidFileError(
        `plus de ${BACKUP_MAX_BYTES / 1024 / 1024} Mo une fois décompressé`,
        { cause: error },
      )
    }
    // DecompressionStream rejects corrupt or truncated gzip data with a TypeError.
    if (error instanceof TypeError)
      throw new InvalidFileError('archive gzip illisible', { cause: error })
    throw error
  }
}
