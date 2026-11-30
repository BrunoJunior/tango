import { parseLegacyProgress, type LegacyProgress } from '../domain/learning/legacy-progress.ts'
import { hasUserData, loadSettings, replaceUserData } from '../infrastructure/database.ts'
import { loadKanji, loadWords } from '../infrastructure/reference-data.ts'
import { parseImportedFile } from './imported-file.ts'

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
  // No settings: they stay as they are (D91).
  await replaceUserData({
    cards: [...progress.kanjiCards, ...progress.wordCards],
    reviews: [],
    notes: progress.notes,
    sessions: [],
  })
  return {
    kanji: progress.kanjiCards.length,
    words: progress.wordCards.length,
    notes: progress.notes.length,
  }
}

async function parseLegacyFile(fileContent: string): Promise<LegacyProgress> {
  const [kanji, words, { targetRetention }] = await Promise.all([
    loadKanji(),
    loadWords(),
    loadSettings(),
  ])
  const reference = { kanji: kanji.map((entry) => entry.character), words }
  return parseImportedFile(fileContent, (data) =>
    parseLegacyProgress(data, reference, targetRetention),
  )
}
