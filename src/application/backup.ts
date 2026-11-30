import {
  backupFileName,
  parseBackup,
  serializeBackup,
  type RestoredData,
} from '../domain/learning/backup.ts'
import { hasUserData, loadUserData, replaceUserData } from '../infrastructure/database.ts'
import { parseImportedFile } from './imported-file.ts'

export interface BackupFile {
  readonly name: string
  readonly content: string
}

/** Every user table in a JSON file; reference data is never exported (D20). */
export async function exportBackup(now: Date): Promise<BackupFile> {
  return { name: backupFileName(now), content: serializeBackup(await loadUserData(), now) }
}

/**
 * Restores a backup. The file is checked in full before anything is asked or written; stored
 * data is replaced only if `confirmOverwrite` agrees (D45). Null when declined.
 */
export async function importBackup(
  fileContent: string,
  confirmOverwrite: () => boolean,
): Promise<RestoredData | null> {
  const userData = parseImportedFile(fileContent, parseBackup)
  if ((await hasUserData()) && !confirmOverwrite()) return null
  await replaceUserData(userData)
  return userData
}
