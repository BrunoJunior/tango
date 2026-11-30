import { describe, expect, it } from 'vitest'
import type { Card } from '../card.ts'
import type { Rating } from '../review.ts'
import { cardStatus, isKnownOrBetter } from '../status.ts'

function card(stability: number, lastRating: Rating = 'Good'): Card {
  return {
    cardKey: 'kanji:言:meaning',
    state: 'review',
    due: new Date(2026, 11, 5, 9, 0),
    stability,
    difficulty: 5,
    scheduledDays: 6,
    learningSteps: 0,
    reps: 3,
    lapses: 0,
    lastReview: new Date(2026, 10, 29, 9, 0),
    lastRating,
  }
}

describe('cardStatus', () => {
  it('is new for an item never answered, which has no card', () => {
    expect(cardStatus(undefined)).toBe('new')
  })

  it('is seen when the last review was rated Again, whatever the stability', () => {
    expect(cardStatus(card(0.21, 'Again'))).toBe('seen')
    expect(cardStatus(card(30, 'Again'))).toBe('seen')
  })

  it.each([
    [0.5, 'Good', 'inProgress'],
    [6.99, 'Hard', 'inProgress'],
    [7, 'Good', 'known'],
    [20.99, 'Hard', 'known'],
    [21, 'Good', 'mastered'],
    [100, 'Hard', 'mastered'],
  ] as const)(
    'with a stability of %s days and a last %s rating, is %s',
    (stability, lastRating, status) => {
      expect(cardStatus(card(stability, lastRating))).toBe(status)
    },
  )
})

describe('isKnownOrBetter', () => {
  it.each([
    ['new', false],
    ['seen', false],
    ['inProgress', false],
    ['known', true],
    ['mastered', true],
  ] as const)('%s: %s', (status, expected) => {
    expect(isKnownOrBetter(status)).toBe(expected)
  })
})
