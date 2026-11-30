import { describe, expect, it } from 'vitest'
import type { AnswerPath } from '../review.ts'
import { sessionScore } from '../session-record.ts'

describe('sessionScore', () => {
  it.each<[readonly AnswerPath[], number]>([
    [['L+'], 20],
    [['Q+'], 10],
    [['L-'], 0],
    [['Q-', '?'], 0],
    [['L+', 'Q+', 'L-', '?'], 7.5],
  ])('scores %j out of 20: a free recall counts 1, a multiple choice half', (paths, score) => {
    expect(sessionScore(paths)).toBe(score)
  })

  it('keeps the exact score, rounded for display only', () => {
    expect(sessionScore(['L+', 'L-', '?'])).toBeCloseTo(20 / 3, 12)
  })

  it('gives an exact score when there is one', () => {
    // 3 L+ and 1 Q+ out of 25: 3.5 × 20 / 25 is 2.8; dividing first gives 2.8000000000000003.
    const paths: AnswerPath[] = [
      ...Array<AnswerPath>(3).fill('L+'),
      'Q+',
      ...Array<AnswerPath>(21).fill('?'),
    ]

    expect(sessionScore(paths)).toBe(2.8)
  })

  it('refuses a session without answers', () => {
    expect(() => sessionScore([])).toThrow('A session without answers has no score')
  })
})
