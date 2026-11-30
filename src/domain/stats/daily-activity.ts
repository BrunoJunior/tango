import { rating, type Review } from '../card/review.ts'
import { studyDay } from '../card/study-day.ts'

/** Length of the daily charts, in study days, the current one included (D99). */
export const CHART_DAYS = 30

/** Answers of one study day, and the share of them rated Again. */
export interface DailyActivity {
  /** Study day, `YYYY-MM-DD`. */
  readonly day: string
  readonly answers: number
  /** Answers rated Again: `L-`, `Q-` and `?`. */
  readonly errors: number
  /** `errors / answers`; null on a day without answers, which has nothing to rate. */
  readonly errorRate: number | null
}

/** The last CHART_DAYS study days, `YYYY-MM-DD`, oldest first, ending with the current one. */
export function chartDays(now: Date): readonly string[] {
  // Noon of each calendar day: its study day is that day, whatever the DST changes.
  const today = new Date(`${studyDay(now)}T12:00`)
  return Array.from({ length: CHART_DAYS }, (_, index) =>
    studyDay(
      new Date(today.getFullYear(), today.getMonth(), today.getDate() - CHART_DAYS + 1 + index, 12),
    ),
  )
}

/**
 * Answers and errors of each of the last CHART_DAYS study days, oldest first; answers outside them
 * are ignored. The rating is derived from the path: a restored backup may carry another one.
 */
export function dailyActivity(
  reviews: readonly Pick<Review, 'answeredAt' | 'path'>[],
  now: Date,
): readonly DailyActivity[] {
  const counts = new Map(chartDays(now).map((day) => [day, { answers: 0, errors: 0 }]))
  for (const review of reviews) {
    const count = counts.get(studyDay(review.answeredAt))
    if (!count) continue
    count.answers += 1
    if (rating(review.path) === 'Again') count.errors += 1
  }
  return [...counts].map(([day, { answers, errors }]) => ({
    day,
    answers,
    errors,
    errorRate: answers === 0 ? null : errors / answers,
  }))
}
