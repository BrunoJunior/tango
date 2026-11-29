import { parseLegacyProgress, type LegacyProgress } from '../domain/learning/legacy-progress.ts'
import { hasUserData, replaceUserData } from '../infrastructure/database.ts'
import { loadKanji, loadWordForms } from '../infrastructure/reference-data.ts'

/** The legacy file is not valid: its message, in French, names the faulty entry. */
export class InvalidLegacyFileError extends Error {}

export interface LegacyImportSummary {
  readonly kanji: number
  readonly words: number
  readonly notes: number
}

/**
 * Imports the progress tracked on Claude.ai. The file is checked in full before anything is asked
 * or written; stored data is replaced only if `confirmOverwrite` agrees (D45). Null when declined.
 */
export async function importLegacyProgress(
  fileContent: string,
  confirmOverwrite: () => boolean,
): Promise<LegacyImportSummary | null> {
  const progress = await parseLegacyFile(fileContent)
  if ((await hasUserData()) && !confirmOverwrite()) return null
  await replaceUserData([...progress.kanjiCards, ...progress.wordCards], progress.notes)
  return {
    kanji: progress.kanjiCards.length,
    words: progress.wordCards.length,
    notes: progress.notes.length,
  }
}

async function parseLegacyFile(fileContent: string): Promise<LegacyProgress> {
  const [kanji, words] = await Promise.all([loadKanji(), loadWordForms()])
  try {
    const data: unknown = JSON.parse(fileContent)
    const reference = { kanji: kanji.map((entry) => entry.character), words }
    return parseLegacyProgress(data, reference)
  } catch (error) {
    // JSON.parse messages are in English and engine-specific.
    const reason = error instanceof SyntaxError ? 'JSON illisible' : (error as Error).message
    throw new InvalidLegacyFileError(reason, { cause: error })
  }
}
