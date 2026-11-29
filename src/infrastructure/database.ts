import { Dexie, type EntityTable } from 'dexie'
import type { Review } from '../domain/learning/review.ts'
import { studyDay } from '../domain/learning/study-day.ts'

// The study day is computed once, when the review is saved, so "reviewed today" is an exact
// index match instead of a date range rebuilt around the 4 a.m. rollover and DST.
interface StoredReview extends Review {
  readonly id: number
  readonly studyDay: string
}

export const db = new Dexie('tango') as Dexie & {
  reviews: EntityTable<StoredReview, 'id'>
}

// No migration code: Sprint 1 data is disposable (D29).
db.version(1).stores({ reviews: '++id, studyDay' })

export async function saveReview(review: Review): Promise<void> {
  await db.reviews.add({ ...review, studyDay: studyDay(review.answeredAt) })
}

/** Card keys already reviewed on the study day containing `now`. */
export async function cardKeysReviewedToday(now: Date): Promise<Set<string>> {
  const reviews = await db.reviews.where('studyDay').equals(studyDay(now)).toArray()
  return new Set(reviews.map((review) => review.cardKey))
}
