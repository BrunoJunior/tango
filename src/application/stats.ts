import { averageScore, type AverageScore } from '../domain/stats/average-score.ts'
import {
  facetCompletion,
  jlptCompletion,
  type FacetCompletion,
  type LevelCompletion,
} from '../domain/stats/completion.ts'
import { chartDays, dailyActivity, type DailyActivity } from '../domain/stats/daily-activity.ts'
import type { FinishedSession } from '../domain/session/session-record.ts'
import {
  loadCards,
  loadFinishedSessions,
  loadReviewsOn,
  loadWeightedScores,
} from '../infrastructure/database.ts'
import { loadKanji, loadWords } from '../infrastructure/reference-data.ts'

export {
  AVERAGE_MONTHS,
  type AverageScore,
  type MonthlyAverage,
} from '../domain/stats/average-score.ts'
export { countChartMax, rateChartMax, referenceLines } from '../domain/stats/chart-scale.ts'
export {
  completionFacetName,
  completionPercent,
  completionPercentText,
  completionText,
  jlptLevelName,
  ringBounds,
  type CompletionFacet,
  type FacetCompletion,
  type GroupCompletion,
  type LevelCompletion,
  type RingBounds,
} from '../domain/stats/completion.ts'
export { CHART_DAYS, type DailyActivity } from '../domain/stats/daily-activity.ts'
export type { FinishedSession } from '../domain/session/session-record.ts'

/** Finished sessions in the score chart of the « Dernière note » tile and its sub-screen (D109). */
export const SCORE_CHART_SESSIONS = 7

/** Completion of each JLPT level from the stored cards; reads only. */
export async function loadJlptCompletion(): Promise<readonly LevelCompletion[]> {
  const [kanji, cards] = await Promise.all([loadKanji(), loadCards()])
  return jlptCompletion(kanji, cards)
}

/** Completion of each facet from the reference data and the stored cards; reads only (D125). */
export async function loadFacetCompletion(): Promise<readonly FacetCompletion[]> {
  const [kanji, words, cards] = await Promise.all([loadKanji(), loadWords(), loadCards()])
  return facetCompletion(kanji, words, cards)
}

/** Answers and error rate of each of the last study days; reads only the reviews of those days. */
export async function loadDailyActivity(now: Date): Promise<readonly DailyActivity[]> {
  return dailyActivity(await loadReviewsOn(chartDays(now)), now)
}

/** The last SCORE_CHART_SESSIONS finished sessions, of any type, oldest first; reads only. */
export async function loadLatestScores(): Promise<readonly FinishedSession[]> {
  return (await loadFinishedSessions(SCORE_CHART_SESSIONS)).reverse()
}

/** Average of the finished sessions, overall and per month; null without one. Reads only (D111). */
export async function loadAverageScore(now: Date): Promise<AverageScore | null> {
  return averageScore(await loadWeightedScores(), now)
}
