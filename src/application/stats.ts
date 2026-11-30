import { jlptCompletion, type LevelCompletion } from '../domain/stats/completion.ts'
import { mostFailedItems, type FailedItem } from '../domain/session/session.ts'
import type { Word } from '../domain/reference/word.ts'
import { loadCards, loadSettings } from '../infrastructure/database.ts'
import { loadKanji, loadWords, type QuizKanji } from '../infrastructure/reference-data.ts'

export { completionPercentText, type LevelCompletion } from '../domain/stats/completion.ts'
export type { Status } from '../domain/card/status.ts'

export type MostFailedItem = FailedItem<QuizKanji, Word>

/** Completion of each JLPT level from the stored cards; reads only. */
export async function loadJlptCompletion(): Promise<readonly LevelCompletion[]> {
  const [kanji, cards] = await Promise.all([loadKanji(), loadCards()])
  return jlptCompletion(kanji, cards)
}

/** The most failed items, those the most failed session would ask (D96); reads only. */
export async function loadMostFailed(): Promise<readonly MostFailedItem[]> {
  const [kanji, words, cards, settings] = await Promise.all([
    loadKanji(),
    loadWords(),
    loadCards(),
    loadSettings(),
  ])
  return mostFailedItems(kanji, words, cards, settings.maxSessionQuestions)
}
