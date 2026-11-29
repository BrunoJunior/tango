// Must stay first: it installs the global indexedDB that Dexie needs when database.ts is imported.
import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import type { Review } from '../../domain/learning/review.ts'
import { cardKeysReviewedToday, db, saveReview } from '../database.ts'

function review(cardKey: string, answeredAt: Date): Review {
  return { cardKey, sessionId: 'session-1', answeredAt, path: 'L+' }
}

describe('database', () => {
  beforeEach(async () => {
    await db.reviews.clear()
  })

  it('reads back the cards reviewed on the current study day', async () => {
    await saveReview(review('kanji:一:meaning', new Date(2026, 10, 29, 14, 30)))
    await saveReview(review('kanji:二:meaning', new Date(2026, 10, 29, 15, 0)))
    await saveReview(review('kanji:一:meaning', new Date(2026, 10, 29, 16, 0)))
    await saveReview(review('kanji:三:meaning', new Date(2026, 10, 30, 14, 30)))

    expect(await cardKeysReviewedToday(new Date(2026, 10, 29, 20, 0))).toEqual(
      new Set(['kanji:一:meaning', 'kanji:二:meaning']),
    )
  })

  it('files a review by study day around the 4 a.m. rollover', async () => {
    await saveReview(review('kanji:一:meaning', new Date(2026, 10, 29, 3, 59)))
    await saveReview(review('kanji:二:meaning', new Date(2026, 10, 29, 4, 0)))

    expect(await cardKeysReviewedToday(new Date(2026, 10, 29, 3, 0))).toEqual(
      new Set(['kanji:一:meaning']),
    )
    expect(await cardKeysReviewedToday(new Date(2026, 10, 29, 23, 0))).toEqual(
      new Set(['kanji:二:meaning']),
    )
  })

  it('stores every review field, the typed answer being optional', async () => {
    const withAnswer: Review = {
      ...review('kanji:一:meaning', new Date(2026, 10, 29, 14, 30)),
      typedAnswer: 'one',
    }
    const withoutAnswer: Review = {
      ...review('kanji:二:meaning', new Date(2026, 10, 29, 14, 31)),
      path: '?',
    }
    await saveReview(withAnswer)
    await saveReview(withoutAnswer)

    const stored = await db.reviews.orderBy('id').toArray()
    expect(stored).toEqual([
      expect.objectContaining(withAnswer),
      expect.objectContaining(withoutAnswer),
    ])
    expect(stored[1]).not.toHaveProperty('typedAnswer')
  })
})
