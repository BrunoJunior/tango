import { parseKanjiList, parseWords } from './reference-format.ts'
// Hashed names (D122): the service worker precaches them without a cache-busting second download.
import kanjiUrl from '../../generated/kanji.json?url'
import wordsUrl from '../../generated/words.json?url'

export type { QuizKanji } from './reference-format.ts'

export const loadKanji = loadOnce(async () => parseKanjiList(await fetchReferenceData(kanjiUrl)))

export const loadWords = loadOnce(async () => {
  const [data, kanji] = await Promise.all([fetchReferenceData(wordsUrl), loadKanji()])
  // The jōyō kanji are those of the kanji file, as when the build made the words (D149).
  return parseWords(data, new Set(kanji.map((entry) => entry.character)))
})

/**
 * Loads and validates on the first call, then gives the same data: it only changes with a new
 * deploy (D122). A failed load is forgotten, so that the next call tries again.
 */
function loadOnce<T>(load: () => Promise<T>): () => Promise<T> {
  let loading: Promise<T> | null = null
  return () =>
    (loading ??= load().catch((error: unknown) => {
      loading = null
      throw error
    }))
}

async function fetchReferenceData(url: string): Promise<unknown> {
  const response = await fetch(url)
  if (!response.ok) throw new Error(`Cannot load reference data ${url}: HTTP ${response.status}`)
  return response.json()
}
