// Must stay first: it installs the global indexedDB that Dexie needs when database.ts is imported.
import 'fake-indexeddb/auto'
import { Dexie } from 'dexie'
import { beforeEach, describe, expect, it } from 'vitest'
import type { Card } from '../../domain/learning/card.ts'
import type { Review } from '../../domain/learning/review.ts'
import { cardKeysReviewedToday, db, saveReview } from '../database.ts'

function review(cardKey: string, answeredAt: Date): Review {
  return { cardKey, sessionId: 'session-1', answeredAt, path: 'L+', rating: 'Good' }
}

async function storedCard(cardKey: string): Promise<Card> {
  const card = await db.cards.get(cardKey)
  if (!card) throw new Error(`no card stored for ${cardKey}`)
  return card
}

describe('database', () => {
  beforeEach(async () => {
    await Promise.all([db.cards.clear(), db.reviews.clear()])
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
      rating: 'Again',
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

  it('creates the card on its first answer, then reschedules it', async () => {
    const firstAnswer = new Date(2026, 10, 29, 14, 30)
    await saveReview(review('kanji:一:meaning', firstAnswer))
    const created = await storedCard('kanji:一:meaning')

    expect(created).toEqual(
      expect.objectContaining({ cardKey: 'kanji:一:meaning', reps: 1, lastReview: firstAnswer }),
    )
    expect(created.due > firstAnswer).toBe(true)

    await saveReview(review('kanji:一:meaning', created.due))

    expect(await storedCard('kanji:一:meaning')).toEqual(
      expect.objectContaining({ reps: 2, lastReview: created.due }),
    )
    expect(await db.cards.count()).toBe(1)
  })

  it('leaves the card untouched when the review cannot be saved', async () => {
    // A function cannot be stored in IndexedDB: adding the review fails after the card was put.
    const unstorable = { ...review('kanji:一:meaning', new Date(2026, 10, 29, 14, 30)) }
    Object.assign(unstorable, { typedAnswer: () => 'one' })

    await expect(saveReview(unstorable)).rejects.toThrow()

    expect(await db.cards.count()).toBe(0)
    expect(await db.reviews.count()).toBe(0)
  })
})

describe('database upgrade to version 2', () => {
  it('purges the Sprint 1 reviews and adds the cards table', async () => {
    db.close()
    await Dexie.delete('tango')
    const sprint1 = new Dexie('tango')
    sprint1.version(1).stores({ reviews: '++id, studyDay' })
    await sprint1.table('reviews').add({ cardKey: 'kanji:一:meaning', studyDay: '2026-11-29' })
    sprint1.close()

    await db.open()

    expect(await db.reviews.count()).toBe(0)
    expect(await db.cards.count()).toBe(0)
  })
})
