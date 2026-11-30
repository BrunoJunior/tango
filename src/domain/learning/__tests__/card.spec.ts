import { describe, expect, it } from 'vitest'
import {
  isDue,
  restoreLastRating,
  reviewCard,
  type Card,
  type CardWithoutLastRating,
} from '../card.ts'
import type { Rating } from '../review.ts'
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
    lastRating: 'Good',
  }
}

describe('reviewCard', () => {
  const answeredAt = new Date(2026, 10, 29, 14, 30)

  it('creates the card on its first answer', () => {
    const card = reviewCard(undefined, review(answeredAt, 'Good'), 90)

    expect(card).toEqual(
      expect.objectContaining({ cardKey: CARD_KEY, reps: 1, lapses: 0, lastReview: answeredAt }),
    )
  })

  it.each(['Again', 'Hard', 'Good'] as const)(
    'schedules a %s answer on a later study day, never the same one',
    (reviewRating) => {
      const card = reviewCard(undefined, review(answeredAt, reviewRating), 90)

      expect(studyDay(card.due) > studyDay(answeredAt)).toBe(true)
      expect(isDue(card, answeredAt)).toBe(false)
    },
  )

  it('brings a failed card back on the next study day', () => {
    const card = reviewCard(undefined, review(answeredAt, 'Again'), 90)

    expect(studyDay(card.due)).toBe('2026-11-30')
  })

  it('keeps a failed late-night card out of the rest of that study day', () => {
    // 1 a.m. still belongs to the previous study day.
    const lateNight = new Date(2026, 10, 30, 1, 0)
    const card = reviewCard(undefined, review(lateNight, 'Again'), 90)

    expect(isDue(card, lateNight)).toBe(false)
    expect(studyDay(card.due) > studyDay(lateNight)).toBe(true)
  })

  it('keeps a failed card out of the rest of the study day when clocks fall back', () => {
    // Paris, 2026-10-25: the night has 25 hours, so 24 hours after 4:30 a.m. is 3:30 a.m.
    const beforeFallBack = new Date(2026, 9, 24, 4, 30)
    const card = reviewCard(undefined, review(beforeFallBack, 'Again'), 90)

    expect(card.due).toEqual(new Date(2026, 9, 25, 4, 30))
    expect(isDue(card, new Date(2026, 9, 24, 20, 0))).toBe(false)
  })

  it('spaces Good further than Hard, and Hard at least as far as Again', () => {
    const due = (reviewRating: Rating) =>
      reviewCard(undefined, review(answeredAt, reviewRating), 90).due.getTime()

    expect(due('Good')).toBeGreaterThan(due('Hard'))
    expect(due('Hard')).toBeGreaterThanOrEqual(due('Again'))
  })

  it.each(['Again', 'Hard', 'Good'] as const)(
    'records the %s rating of the answer',
    (reviewRating) => {
      const first = reviewCard(undefined, review(answeredAt, 'Good'), 90)

      expect(reviewCard(first, review(first.due, reviewRating), 90).lastRating).toBe(reviewRating)
    },
  )

  it('updates an existing card from its previous state', () => {
    const first = reviewCard(undefined, review(answeredAt, 'Good'), 90)
    const second = reviewCard(first, review(first.due, 'Good'), 90)

    expect(second).toEqual(expect.objectContaining({ cardKey: CARD_KEY, reps: 2, lapses: 0 }))
    expect(second.lastReview).toEqual(first.due)
    expect(second.scheduledDays).toBeGreaterThan(first.scheduledDays)
  })

  it('counts a lapse when a reviewed card is failed', () => {
    const first = reviewCard(undefined, review(answeredAt, 'Good'), 90)
    const second = reviewCard(first, review(first.due, 'Again'), 90)

    expect(second.lapses).toBe(1)
  })

  it('schedules an answer dated before the last review from the last review', () => {
    // Clock moved back, or a backup restored from a device whose clock was ahead.
    const first = reviewCard(undefined, review(answeredAt, 'Good'), 90)
    const earlier = new Date(2026, 10, 27, 9, 0)

    const second = reviewCard(first, review(earlier, 'Good'), 90)

    expect(second).toEqual(reviewCard(first, review(answeredAt, 'Good'), 90))
    expect(second.lastReview).toEqual(answeredAt)
  })

  it('spaces the reviews further when the target retention is lower', () => {
    const first = reviewCard(undefined, review(answeredAt, 'Good'), 90)
    const scheduledDays = (targetRetention: number) =>
      reviewCard(first, review(first.due, 'Good'), targetRetention).scheduledDays

    expect(scheduledDays(80)).toBeGreaterThan(scheduledDays(90))
    expect(scheduledDays(97)).toBeLessThan(scheduledDays(90))
  })

  it('carries the whole FSRS state from one answer to the next', () => {
    // Reference values from ts-fsrs 5.4.2 (FSRS-6 default weights, 90 % retention, no fuzz).
    // Pins the translation to and from ts-fsrs, the configuration, and the library behavior.
    const ratings: Rating[] = ['Good', 'Good', 'Again', 'Again', 'Good']
    const card = ratings.reduce<Card | undefined>(
      (previous, reviewRating) =>
        reviewCard(previous, review(previous?.due ?? answeredAt, reviewRating), 90),
      undefined,
    )

    expect(card).toEqual({
      cardKey: CARD_KEY,
      state: 'review',
      due: new Date(2026, 11, 22, 14, 30),
      stability: 1.35540454,
      difficulty: 9.11417507,
      scheduledDays: 3,
      learningSteps: 0,
      reps: 5,
      lapses: 2,
      lastReview: new Date(2026, 11, 19, 14, 30),
      lastRating: 'Good',
    })
  })
})

describe('restoreLastRating', () => {
  const answeredAt = new Date(2026, 10, 29, 14, 30)

  /** The card as stored before it recorded its last rating. */
  function withoutLastRating(card: Card): CardWithoutLastRating {
    const stored: Record<string, unknown> = { ...card }
    delete stored.lastRating
    return stored as CardWithoutLastRating
  }

  function cardAfter(ratings: readonly Rating[], cardKey = CARD_KEY): Card {
    return ratings.reduce<Card | undefined>(
      (previous, reviewRating) =>
        reviewCard(previous, { ...review(previous?.due ?? answeredAt, reviewRating), cardKey }, 90),
      undefined,
    ) as Card
  }

  it('takes the rating of the latest review of each card, in saving order', () => {
    const failed = cardAfter(['Good', 'Again'])
    const other = cardAfter(['Hard'], 'word:25:jp_fr')
    const reviews = [
      { cardKey: CARD_KEY, rating: 'Good' },
      { cardKey: 'word:25:jp_fr', rating: 'Hard' },
      { cardKey: CARD_KEY, rating: 'Again' },
    ] as const

    expect(restoreLastRating([failed, other].map(withoutLastRating), reviews)).toEqual([
      failed,
      other,
    ])
  })

  it.each([
    [['Again'], 'Again'],
    [['Good', 'Again'], 'Again'],
    [['Again', 'Again'], 'Again'],
    [['Good'], 'Good'],
    [['Again', 'Good'], 'Good'],
    [['Again', 'Hard'], 'Good'],
    [['Hard'], 'Good'],
  ] as const)(
    'infers the last rating of a card without review from its interval: %o gives %s',
    (ratings, expected) => {
      const [restored] = restoreLastRating([withoutLastRating(cardAfter(ratings))], [])

      expect(restored?.lastRating).toBe(expected)
    },
  )

  it('misses an Again that ts-fsrs scheduled beyond one day, after the interval had grown', () => {
    const forgotten = cardAfter(['Good', 'Good', 'Again'])

    expect(forgotten.scheduledDays).toBe(2)
    expect(restoreLastRating([withoutLastRating(forgotten)], [])[0]?.lastRating).toBe('Good')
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
