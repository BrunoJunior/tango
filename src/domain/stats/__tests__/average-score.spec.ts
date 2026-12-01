import { describe, expect, it } from 'vitest'
import type { AnswerPath } from '../../card/review.ts'
import { sessionScore } from '../../session/session-record.ts'
import {
  AVERAGE_MONTHS,
  averageMonths,
  averageScore,
  type AverageScore,
  type WeightedScore,
} from '../average-score.ts'

// Mid-morning of study day 2026-12-01 (Europe/Paris in the tests).
const NOW = new Date(2026, 11, 1, 10, 0)

/** The average of `sessions` at NOW, which must exist. */
function averageAtNow(sessions: readonly WeightedScore[]): AverageScore {
  const average = averageScore(sessions, NOW)
  if (!average) throw new Error('no average')
  return average
}

function session(endedAt: Date, score: number, answers: number) {
  return { endedAt, score, answers }
}

describe('averageMonths', () => {
  it('gives the last 12 months, oldest first, ending with the current one', () => {
    expect(AVERAGE_MONTHS).toBe(12)
    const months = averageMonths(NOW)
    expect(months).toHaveLength(12)
    expect(months[0]).toBe('2026-01')
    expect(months.at(-1)).toBe('2026-12')
  })

  it('spans a year change', () => {
    expect(averageMonths(new Date(2027, 1, 15, 10, 0)).slice(0, 2)).toEqual(['2026-03', '2026-04'])
  })

  it('ends with the previous month before the 4 a.m. rollover of its first day', () => {
    expect(averageMonths(new Date(2026, 11, 1, 3, 59)).at(-1)).toBe('2026-11')
  })
})

describe('averageScore', () => {
  it('is null without a finished session', () => {
    expect(averageScore([], NOW)).toBeNull()
  })

  it('is null when no finished session has an answer stored', () => {
    // A restored backup may hold a session without its reviews: it weighs nothing.
    expect(averageScore([session(new Date(2026, 10, 30, 9, 0), 7.5, 0)], NOW)).toBeNull()
  })

  it('weights each score by the number of answers of its session', () => {
    const { overall } = averageAtNow([
      session(new Date(2026, 10, 30, 9, 0), 20, 10),
      session(new Date(2026, 11, 1, 9, 0), 0, 30),
    ])
    expect(overall).toBe(5)
  })

  it('equals the score over every answer of the sessions', () => {
    const first = ['L+', 'Q+', 'L-'] as const
    const second = ['L+', 'L+', '?', 'Q+', 'Q-'] as const
    const { overall } = averageAtNow([
      session(new Date(2026, 10, 30, 9, 0), sessionScore(first), first.length),
      session(new Date(2026, 11, 1, 9, 0), sessionScore(second), second.length),
    ])
    expect(overall).toBe(sessionScore([...first, ...second]))
  })

  it('keeps exact halves: 25 points over 80 answers is 6.25, shown 6,3 (D76)', () => {
    const first: AnswerPath[] = ['Q+', ...Array<AnswerPath>(49).fill('L-')]
    const second: AnswerPath[] = [
      ...Array<AnswerPath>(24).fill('L+'),
      'Q+',
      ...Array<AnswerPath>(5).fill('L-'),
    ]
    const { overall } = averageAtNow([
      session(new Date(2026, 10, 30, 9, 0), sessionScore(first), first.length),
      session(new Date(2026, 11, 1, 9, 0), sessionScore(second), second.length),
    ])
    expect(overall).toBe(6.25)
  })

  it('counts a session ended before the 12 months in the overall average only', () => {
    const average = averageAtNow([
      session(new Date(2025, 11, 31, 9, 0), 20, 10),
      session(new Date(2026, 11, 1, 9, 0), 10, 10),
    ])
    expect(average.overall).toBe(15)
    expect(average.months.map(({ score }) => score)).toEqual([...Array<null>(11).fill(null), 10])
  })

  it('gives each of the 12 months its weighted average and number of sessions', () => {
    const { months } = averageAtNow([
      session(new Date(2026, 11, 1, 9, 0), 20, 10),
      session(new Date(2026, 11, 1, 18, 0), 10, 40),
      session(new Date(2026, 9, 31, 22, 0), 15, 20),
    ])
    expect(months).toHaveLength(12)
    expect(months.at(-1)).toEqual({ month: '2026-12', score: 12, sessions: 2 })
    expect(months.at(-3)).toEqual({ month: '2026-10', score: 15, sessions: 1 })
  })

  it('gives a month without a finished session no average', () => {
    const { months } = averageAtNow([session(new Date(2026, 11, 1, 9, 0), 20, 10)])
    expect(months.at(-2)).toEqual({ month: '2026-11', score: null, sessions: 0 })
  })

  it('counts a session ended before 4 a.m. for the month of its study day', () => {
    const { months } = averageAtNow([session(new Date(2026, 11, 1, 2, 0), 20, 10)])
    expect(months.at(-2)).toEqual({ month: '2026-11', score: 20, sessions: 1 })
    expect(months.at(-1)).toEqual({ month: '2026-12', score: null, sessions: 0 })
  })

  it('leaves a session without answers out of its month', () => {
    const { months } = averageAtNow([
      session(new Date(2026, 11, 1, 9, 0), 20, 10),
      session(new Date(2026, 10, 20, 9, 0), 7.5, 0),
    ])
    expect(months.at(-2)).toEqual({ month: '2026-11', score: null, sessions: 0 })
  })
})
