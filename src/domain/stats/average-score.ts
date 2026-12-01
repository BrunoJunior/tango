import { studyDay } from '../card/study-day.ts'

/** Months in the chart of the « Moyenne » tile, the current one included (D111). */
export const AVERAGE_MONTHS = 12

/** A finished session's exact score and its number of answers, the weight of that score (D111). */
export interface WeightedScore {
  readonly endedAt: Date
  readonly score: number
  readonly answers: number
}

/** Weighted average of the sessions that ended in one month. */
export interface MonthlyAverage {
  /** Month of the study day of the sessions' end, `YYYY-MM`. */
  readonly month: string
  /** Exact score out of 20; null in a month without a finished session. */
  readonly score: number | null
  readonly sessions: number
}

/** Average of every finished session, then of each of the last AVERAGE_MONTHS months (D111). */
export interface AverageScore {
  readonly overall: number
  readonly months: readonly MonthlyAverage[]
}

/** The last AVERAGE_MONTHS months, `YYYY-MM`, oldest first, ending with the current study day's. */
export function averageMonths(now: Date): readonly string[] {
  const today = new Date(`${studyDay(now)}T12:00`)
  return Array.from({ length: AVERAGE_MONTHS }, (_, index) => {
    const first = new Date(today.getFullYear(), today.getMonth() - AVERAGE_MONTHS + 1 + index, 1)
    return `${first.getFullYear()}-${String(first.getMonth() + 1).padStart(2, '0')}`
  })
}

/**
 * Scores weighted by their number of answers: the score over every answer of the sessions, as if
 * they were one (D111). Null without an answer; a session without answers weighs nothing.
 */
export function averageScore(sessions: readonly WeightedScore[], now: Date): AverageScore | null {
  const answered = sessions.filter(({ answers }) => answers > 0)
  const overall = weightedAverage(answered)
  if (overall === null) return null
  const months = averageMonths(now).map((month) => {
    // A session counts for the month of its study day, like its answers (4 a.m. rollover).
    const inMonth = answered.filter(({ endedAt }) => studyDay(endedAt).startsWith(month))
    return { month, score: weightedAverage(inMonth), sessions: inMonth.length }
  })
  return { overall, months }
}

function weightedAverage(sessions: readonly WeightedScore[]): number | null {
  if (sessions.length === 0) return null
  const answers = sessions.reduce((sum, session) => sum + session.answers, 0)
  // score × answers is 20 × points, a multiple of 10: rounded back to it, the average is
  // sessionScore over every answer, exact halves kept (D76).
  const twentyPoints = sessions.reduce(
    (sum, { score, answers }) => sum + Math.round((score * answers) / 10) * 10,
    0,
  )
  return twentyPoints / answers
}
