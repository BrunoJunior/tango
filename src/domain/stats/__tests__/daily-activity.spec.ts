import { describe, expect, it } from 'vitest'
import type { AnswerPath } from '../../card/review.ts'
import { CHART_DAYS, chartDays, dailyActivity } from '../daily-activity.ts'

// Mid-morning of study day 2026-11-30 (Europe/Paris in the tests).
const NOW = new Date(2026, 10, 30, 10, 0)

function answer(answeredAt: Date, path: AnswerPath) {
  return { answeredAt, path }
}

describe('chartDays', () => {
  it('gives the last 30 study days, oldest first, ending with the current one', () => {
    const days = chartDays(NOW)
    expect(CHART_DAYS).toBe(30)
    expect(days).toHaveLength(30)
    expect(days[0]).toBe('2026-11-01')
    expect(days.at(-1)).toBe('2026-11-30')
  })

  it('ends with the previous day before the 4 a.m. rollover', () => {
    expect(chartDays(new Date(2026, 11, 1, 3, 59)).at(-1)).toBe('2026-11-30')
  })

  it('spans a daylight saving change and a month end without skipping a day', () => {
    // Paris leaves summer time on 2026-10-25.
    const days = chartDays(new Date(2026, 10, 5, 10, 0))
    expect(days.slice(0, 2)).toEqual(['2026-10-07', '2026-10-08'])
    expect(days.slice(23, 26)).toEqual(['2026-10-30', '2026-10-31', '2026-11-01'])
    expect(new Set(days).size).toBe(30)
  })
})

describe('dailyActivity', () => {
  it('gives every day of the window, a day without answers at 0 with no error rate', () => {
    const activity = dailyActivity([], NOW)
    expect(activity).toHaveLength(30)
    expect(activity[0]).toEqual({ day: '2026-11-01', answers: 0, errors: 0, errorRate: null })
  })

  it('counts the answers of each study day and the share rated Again', () => {
    const activity = dailyActivity(
      [
        answer(new Date(2026, 10, 30, 9, 0), 'L+'),
        answer(new Date(2026, 10, 30, 9, 1), 'Q+'),
        answer(new Date(2026, 10, 30, 9, 2), 'L-'),
        answer(new Date(2026, 10, 30, 9, 3), 'Q-'),
        answer(new Date(2026, 10, 30, 9, 4), '?'),
        answer(new Date(2026, 10, 28, 20, 0), 'L+'),
      ],
      NOW,
    )
    expect(activity.at(-1)).toEqual({ day: '2026-11-30', answers: 5, errors: 3, errorRate: 0.6 })
    expect(activity.at(-2)).toEqual({ day: '2026-11-29', answers: 0, errors: 0, errorRate: null })
    expect(activity.at(-3)).toEqual({ day: '2026-11-28', answers: 1, errors: 0, errorRate: 0 })
  })

  it('counts an answer before 4 a.m. for the previous study day', () => {
    const activity = dailyActivity([answer(new Date(2026, 10, 30, 3, 59), '?')], NOW)
    expect(activity.at(-2)).toEqual({ day: '2026-11-29', answers: 1, errors: 1, errorRate: 1 })
    expect(activity.at(-1)?.answers).toBe(0)
  })

  it('ignores answers outside the window', () => {
    const activity = dailyActivity(
      [answer(new Date(2026, 9, 31, 23, 0), 'L+'), answer(new Date(2026, 11, 1, 4, 0), 'L+')],
      NOW,
    )
    expect(activity.reduce((sum, day) => sum + day.answers, 0)).toBe(0)
  })
})
