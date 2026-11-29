import { Dexie, type EntityTable } from 'dexie'
import { reviewCard, type Card } from '../domain/learning/card.ts'
import type { Review } from '../domain/learning/review.ts'
import { studyDay } from '../domain/learning/study-day.ts'

// The study day is computed once, when the review is saved, so "reviewed today" is an exact
// index match instead of a date range rebuilt around the 4 a.m. rollover and DST.
interface StoredReview extends Review {
  readonly id: number
  readonly studyDay: string
}

export const db = new Dexie('tango') as Dexie & {
  cards: EntityTable<Card, 'cardKey'>
  reviews: EntityTable<StoredReview, 'id'>
}

db.version(1).stores({ reviews: '++id, studyDay' })
// Sprint 1 reviews carry no FSRS state: they are dropped, not migrated (D29).
// `due` is indexed so due cards can be queried as a range.
db.version(2)
  .stores({ cards: 'cardKey, due' })
  .upgrade((transaction) => transaction.table('reviews').clear())

/** Saves the review and reschedules its card in one transaction: neither is saved alone. */
export async function saveReview(review: Review): Promise<void> {
  await db.transaction('rw', db.cards, db.reviews, async () => {
    const card = await db.cards.get(review.cardKey)
    await db.cards.put(reviewCard(card, review))
    await db.reviews.add({ ...review, studyDay: studyDay(review.answeredAt) })
  })
}

/** Every stored card: session composition filters them in the domain (D49). */
export function loadCards(): Promise<Card[]> {
  return db.cards.toArray()
}
