import { jlptCompletion, type LevelCompletion } from '../domain/stats/completion.ts'
import { chartDays, dailyActivity, type DailyActivity } from '../domain/stats/daily-activity.ts'
import { loadCards, loadReviewsOn } from '../infrastructure/database.ts'
import { loadKanji } from '../infrastructure/reference-data.ts'

export { completionPercentText, type LevelCompletion } from '../domain/stats/completion.ts'
export type { DailyActivity } from '../domain/stats/daily-activity.ts'

/** Completion of each JLPT level from the stored cards; reads only. */
export async function loadJlptCompletion(): Promise<readonly LevelCompletion[]> {
  const [kanji, cards] = await Promise.all([loadKanji(), loadCards()])
  return jlptCompletion(kanji, cards)
}

/** Answers and error rate of each of the last study days; reads only the reviews of those days. */
export async function loadDailyActivity(now: Date): Promise<readonly DailyActivity[]> {
  return dailyActivity(await loadReviewsOn(chartDays(now)), now)
}
