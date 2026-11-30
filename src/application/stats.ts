import { jlptCompletion, type LevelCompletion } from '../domain/learning/completion.ts'
import { loadCards } from '../infrastructure/database.ts'
import { loadKanji } from '../infrastructure/reference-data.ts'

export { completionPercentText, type LevelCompletion } from '../domain/learning/completion.ts'

/** Completion of each JLPT level from the stored cards; reads only. */
export async function loadJlptCompletion(): Promise<readonly LevelCompletion[]> {
  const [kanji, cards] = await Promise.all([loadKanji(), loadCards()])
  return jlptCompletion(kanji, cards)
}
