// The only module that knows ts-fsrs (D27): everything else sees our Card and Rating types.
import {
  createEmptyCard,
  fsrs,
  generatorParameters,
  Rating as FsrsRating,
  State,
  type Card as FsrsCard,
  type Grade,
} from 'ts-fsrs'
import type { Rating, Review } from './review.ts'
import { studyDayEnd } from './study-day.ts'

/** FSRS state of a card. */
export type CardState = 'new' | 'learning' | 'review' | 'relearning'

/** A card with its FSRS scheduling state. It exists from its first answer on. */
export interface Card {
  readonly cardKey: string
  readonly state: CardState
  readonly due: Date
  readonly stability: number
  readonly difficulty: number
  readonly scheduledDays: number
  readonly learningSteps: number
  readonly reps: number
  /** Number of times the card was forgotten. */
  readonly lapses: number
  readonly lastReview: Date
  /** Rating of the last review: ts-fsrs keeps no trace of it, and the status needs it (D58). */
  readonly lastRating: Rating
}

/** A card stored before it recorded its last rating: database version 3, backup version 1. */
export type CardWithoutLastRating = Omit<Card, 'lastRating'>

// No short-term steps: a failed card comes back on a later day, never in the same session (D27).
// Fuzz is off by default, which keeps scheduling deterministic. The target retention is a setting
// (D89): read at each answer, it only changes the cards scheduled from then on.
function scheduler(targetRetention: number) {
  return fsrs(
    generatorParameters({ enable_short_term: false, request_retention: targetRetention / 100 }),
  )
}

const FSRS_GRADES: Readonly<Record<Rating, Grade>> = {
  Again: FsrsRating.Again,
  Hard: FsrsRating.Hard,
  Good: FsrsRating.Good,
}

const STATES: Readonly<Record<State, CardState>> = {
  [State.New]: 'new',
  [State.Learning]: 'learning',
  [State.Review]: 'review',
  [State.Relearning]: 'relearning',
}

const FSRS_STATES: Readonly<Record<CardState, State>> = {
  new: State.New,
  learning: State.Learning,
  review: State.Review,
  relearning: State.Relearning,
}

/**
 * Reschedules the card after the review; the card is created on its first answer. An answer dated
 * before the last review (clock moved back, backup from a device whose clock was ahead) is
 * scheduled from the last review: ts-fsrs rejects a negative elapsed time (D57). The target
 * retention is in percent (D89).
 */
export function reviewCard(
  card: Card | undefined,
  review: Pick<Review, 'cardKey' | 'answeredAt' | 'rating'>,
  targetRetention: number,
): Card {
  const previous = card ? toFsrsCard(card) : createEmptyCard(review.answeredAt)
  const reviewedAt =
    card && review.answeredAt < card.lastReview ? card.lastReview : review.answeredAt
  const next = scheduler(targetRetention).next(
    previous,
    reviewedAt,
    FSRS_GRADES[review.rating],
  ).card
  return { ...fromFsrsCard(review.cardKey, next, reviewedAt), lastRating: review.rating }
}

/**
 * Gives each card the rating of its latest review, the reviews being in saving order. A card with
 * no review (imported from the old progress file, D52) gets a rating inferred from its interval
 * (D58).
 */
export function restoreLastRating(
  cards: readonly CardWithoutLastRating[],
  reviews: readonly Pick<Review, 'cardKey' | 'rating'>[],
): Card[] {
  const lastRatings = new Map(reviews.map((review) => [review.cardKey, review.rating]))
  return cards.map((card) => ({
    ...card,
    lastRating: lastRatings.get(card.cardKey) ?? inferredLastRating(card),
  }))
}

// Without fuzz or short-term steps, ts-fsrs schedules Again at least one day out and Hard at
// least one day after Again: a one-day interval means Again. The converse fails once the interval
// has grown (Again after two Goods lands two days out); imported cards had at most six answers in
// four days, and the real file has no such case. Hard and Good cannot be told apart and give the
// same status: Good stands for both.
function inferredLastRating(card: CardWithoutLastRating): Rating {
  return card.scheduledDays === 1 ? 'Again' : 'Good'
}

/** A card is due when its due date falls before the end of the current study day. */
export function isDue(card: Card, now: Date): boolean {
  return card.due < studyDayEnd(now)
}

function toFsrsCard(card: Card): FsrsCard {
  return {
    due: card.due,
    stability: card.stability,
    difficulty: card.difficulty,
    // Deprecated in ts-fsrs 5 and recomputed from last_review: not stored.
    elapsed_days: 0,
    scheduled_days: card.scheduledDays,
    learning_steps: card.learningSteps,
    reps: card.reps,
    lapses: card.lapses,
    state: FSRS_STATES[card.state],
    last_review: card.lastReview,
  }
}

function fromFsrsCard(cardKey: string, card: FsrsCard, reviewedAt: Date): CardWithoutLastRating {
  return {
    cardKey,
    state: STATES[card.state],
    due: addCalendarDays(reviewedAt, card.scheduled_days),
    stability: card.stability,
    difficulty: card.difficulty,
    scheduledDays: card.scheduled_days,
    learningSteps: card.learning_steps,
    reps: card.reps,
    lapses: card.lapses,
    lastReview: card.last_review ?? reviewedAt,
  }
}

// ts-fsrs adds 24-hour blocks: across a DST change the due time shifts by an hour and can land
// on the wrong study day. Calendar days keep the answer's local wall-clock time.
function addCalendarDays(date: Date, days: number): Date {
  const shifted = new Date(date)
  shifted.setDate(shifted.getDate() + days)
  return shifted
}
