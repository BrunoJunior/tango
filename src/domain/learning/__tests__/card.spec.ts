import { describe, expect, it } from 'vitest'
import { isDue, rating, reviewCard, type Card, type Rating } from '../card.ts'
import type { Review } from '../review.ts'
import { studyDay } from '../study-day.ts'

const CARD_KEY = 'kanji:言:meaning'

function review(answeredAt: Date, reviewRating: Rating): Review {
  return { cardKey: CARD_KEY, sessionId: 'session-1', answeredAt, path: 'L+', rating: reviewRating }
}

function cardDueAt(due: Date): Card {
  return {
    cardKey: CARD_KEY,
    state: 'review',
    due,
    stability: 1,
    difficulty: 5,
    scheduledDays: 1,
    learningSteps: 0,
    reps: 1,
    lapses: 0,
    lastReview: new Date(due.getTime() - 24 * 60 * 60 * 1000),
  }
}

describe('rating', () => {
  it.each([
    ['L+', 'Good'],
    ['Q+', 'Hard'],
    ['L-', 'Again'],
    ['Q-', 'Again'],
    ['?', 'Again'],
  ] as const)('maps the answer path %s to %s', (path, expected) => {
    expect(rating(path)).toBe(expected)
  })
})

describe('reviewCard', () => {
  const answeredAt = new Date(2026, 10, 29, 14, 30)

  it('creates the card on its first answer', () => {
    const card = reviewCard(undefined, review(answeredAt, 'Good'))

    expect(card).toEqual(
      expect.objectContaining({ cardKey: CARD_KEY, reps: 1, lapses: 0, lastReview: answeredAt }),
    )
  })

  it.each(['Again', 'Hard', 'Good'] as const)(
    'schedules a %s answer on a later study day, never the same one',
    (reviewRating) => {
      const card = reviewCard(undefined, review(answeredAt, reviewRating))

      expect(studyDay(card.due) > studyDay(answeredAt)).toBe(true)
      expect(isDue(card, answeredAt)).toBe(false)
    },
  )

  it('brings a failed card back on the next study day', () => {
    const card = reviewCard(undefined, review(answeredAt, 'Again'))

    expect(studyDay(card.due)).toBe('2026-11-30')
  })

  it('keeps a failed late-night card out of the rest of that study day', () => {
    // 1 a.m. still belongs to the previous study day.
    const lateNight = new Date(2026, 10, 30, 1, 0)
    const card = reviewCard(undefined, review(lateNight, 'Again'))

    expect(isDue(card, lateNight)).toBe(false)
    expect(studyDay(card.due) > studyDay(lateNight)).toBe(true)
  })

  it('spaces Good further than Hard, and Hard at least as far as Again', () => {
    const due = (reviewRating: Rating) =>
      reviewCard(undefined, review(answeredAt, reviewRating)).due.getTime()

    expect(due('Good')).toBeGreaterThan(due('Hard'))
    expect(due('Hard')).toBeGreaterThanOrEqual(due('Again'))
  })

  it('updates an existing card from its previous state', () => {
    const first = reviewCard(undefined, review(answeredAt, 'Good'))
    const second = reviewCard(first, review(first.due, 'Good'))

    expect(second).toEqual(expect.objectContaining({ cardKey: CARD_KEY, reps: 2, lapses: 0 }))
    expect(second.lastReview).toEqual(first.due)
    expect(second.scheduledDays).toBeGreaterThan(first.scheduledDays)
  })

  it('counts a lapse when a reviewed card is failed', () => {
    const first = reviewCard(undefined, review(answeredAt, 'Good'))
    const second = reviewCard(first, review(first.due, 'Again'))

    expect(second.lapses).toBe(1)
  })
})

describe('isDue', () => {
  const evening = new Date(2026, 10, 29, 20, 0)

  it('is due when the due date has passed', () => {
    expect(isDue(cardDueAt(new Date(2026, 10, 28, 9, 0)), evening)).toBe(true)
  })

  it('is due when the due date falls later in the current study day', () => {
    expect(isDue(cardDueAt(new Date(2026, 10, 29, 23, 0)), evening)).toBe(true)
  })

  it('is due until the 4 a.m. rollover, not after', () => {
    expect(isDue(cardDueAt(new Date(2026, 10, 30, 3, 59)), evening)).toBe(true)
    expect(isDue(cardDueAt(new Date(2026, 10, 30, 4, 0)), evening)).toBe(false)
  })

  it('belongs to the previous study day before 4 a.m.', () => {
    const lateNight = new Date(2026, 10, 30, 1, 0)

    expect(isDue(cardDueAt(new Date(2026, 10, 30, 3, 59)), lateNight)).toBe(true)
    expect(isDue(cardDueAt(new Date(2026, 10, 30, 4, 0)), lateNight)).toBe(false)
  })

  it('uses the 4 a.m. wall-clock rollover across a DST change', () => {
    // Paris, 2026-03-29: clocks spring forward, 4 a.m. CEST is 02:00 UTC.
    const saturdayEvening = new Date(2026, 2, 28, 20, 0)

    expect(isDue(cardDueAt(new Date('2026-03-29T01:59:00Z')), saturdayEvening)).toBe(true)
    expect(isDue(cardDueAt(new Date('2026-03-29T02:00:00Z')), saturdayEvening)).toBe(false)
  })
})
