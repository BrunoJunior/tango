import { averageScore, type AverageScore } from '../domain/stats/average-score.ts'
import {
  facetCompletion,
  jlptCompletion,
  jlptKanjiGrid,
  type FacetCompletion,
  type LevelCompletion,
  type LevelGrid,
} from '../domain/stats/completion.ts'
import { chartDays, dailyActivity, type DailyActivity } from '../domain/stats/daily-activity.ts'
import type { FinishedSession } from '../domain/session/session-record.ts'
import { kanjiItem } from '../domain/session/session.ts'
import { detailedItems, type DetailedItem } from './session.ts'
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
  type GridKanji,
  type GroupCompletion,
  type LevelCompletion,
  type LevelGrid,
  type RingBounds,
} from '../domain/stats/completion.ts'
export { CHART_DAYS, type DailyActivity } from '../domain/stats/daily-activity.ts'
export type { FinishedSession } from '../domain/session/session-record.ts'

/** Finished sessions in the score chart of the « Dernière note » tile and its sub-screen (D109). */
export const SCORE_CHART_SESSIONS = 7

/** Completion of each JLPT level (D119) and of each facet (D125). */
export interface Completions {
  readonly levels: readonly LevelCompletion[]
  readonly facets: readonly FacetCompletion[]
}

/** Both completions from one read of the reference data and the cards (D122); reads only. */
export async function loadCompletions(): Promise<Completions> {
  const [kanji, words, cards] = await Promise.all([loadKanji(), loadWords(), loadCards()])
  return { levels: jlptCompletion(kanji, cards), facets: facetCompletion(kanji, words, cards) }
}

/** Each JLPT level with its kanji in grid order, from one read of the kanji and the cards (D133). */
export async function loadJlptGrid(): Promise<readonly LevelGrid[]> {
  const [kanji, cards] = await Promise.all([loadKanji(), loadCards()])
  return jlptKanjiGrid(kanji, cards)
}

/** The sheet of a kanji opened from the JLPT grid (D133); null for a character not in the data. */
export async function loadKanjiSheet(character: string): Promise<DetailedItem | null> {
  const [kanji, words, cards] = await Promise.all([loadKanji(), loadWords(), loadCards()])
  const entry = kanji.find((candidate) => candidate.character === character)
  if (!entry) return null
  const [item] = await detailedItems([kanjiItem(entry)], words, cards)
  return item ?? null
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
