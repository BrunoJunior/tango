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
import type { AnswerPath, Review } from './review.ts'
import { studyDayEnd } from './study-day.ts'

/** FSRS rating of an answer. Easy is never used. */
export type Rating = 'Again' | 'Hard' | 'Good'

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
}

// No short-term steps: a failed card comes back on a later day, never in the same session (D27).
// Fuzz is off by default, which keeps scheduling deterministic.
const scheduler = fsrs(generatorParameters({ enable_short_term: false, request_retention: 0.9 }))

const RATINGS: Readonly<Record<AnswerPath, Rating>> = {
  'L+': 'Good',
  'Q+': 'Hard',
  'L-': 'Again',
  'Q-': 'Again',
  '?': 'Again',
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

export function rating(path: AnswerPath): Rating {
  return RATINGS[path]
}

/** Reschedules the card after the review; the card is created on its first answer. */
export function reviewCard(card: Card | undefined, review: Review): Card {
  const previous = card ? toFsrsCard(card) : createEmptyCard(review.answeredAt)
  const next = scheduler.next(previous, review.answeredAt, FSRS_GRADES[review.rating]).card
  return fromFsrsCard(review.cardKey, next, review.answeredAt)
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

function fromFsrsCard(cardKey: string, card: FsrsCard, reviewedAt: Date): Card {
  return {
    cardKey,
    state: STATES[card.state],
    due: card.due,
    stability: card.stability,
    difficulty: card.difficulty,
    scheduledDays: card.scheduled_days,
    learningSteps: card.learning_steps,
    reps: card.reps,
    lapses: card.lapses,
    lastReview: card.last_review ?? reviewedAt,
  }
}
