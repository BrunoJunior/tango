import type { MultipleChoice } from './multiple-choice.ts'
import type { AnswerPath, Review } from '../card/review.ts'
import { studyDay } from '../card/study-day.ts'

/** A normal session (due reviews and new items), or one on the most failed items (D96). */
export type SessionType = 'normal' | 'mostFailed'

/** A question as stored with its session: its card and the choices drawn at start (D78). */
export interface SessionQuestion {
  readonly cardKey: string
  readonly multipleChoice: MultipleChoice
}

/**
 * A session as stored: written when it starts, with its questions, then given its end and score
 * when its last answer is saved, its questions dropped. An interrupted session keeps its questions
 * and has neither end nor score (D75, D78).
 */
export interface SessionRecord {
  readonly id: string
  readonly type: SessionType
  readonly startedAt: Date
  /** In the order asked; absent once finished, and from sessions stored before D78 or restored. */
  readonly questions?: readonly SessionQuestion[]
  readonly endedAt?: Date
  /** Exact score out of 20; rounded for display only (D76). */
  readonly score?: number
}

/** A session ended by its last answer, with its score (D75). */
export type FinishedSession = SessionRecord & { readonly endedAt: Date; readonly score: number }

/** Whether the session is finished; an interrupted one has neither end nor score (D75). */
export function isFinished(session: SessionRecord): session is FinishedSession {
  return session.score !== undefined
}

/** An interrupted session that can be resumed at `position`, its first unanswered question. */
export interface ResumableSession {
  readonly id: string
  readonly questions: readonly SessionQuestion[]
  readonly position: number
}

/**
 * What the home screen does with the latest session (D79): resume it, or finish it at its last
 * answer when the app was closed between that answer and the score.
 */
export type InterruptedSession =
  | { readonly kind: 'resumable'; readonly session: ResumableSession }
  | { readonly kind: 'answered'; readonly lastAnsweredAt: Date }

/**
 * The session, if interrupted on the current study day with its questions stored: resumable at its
 * first unanswered question, or answered when none is left; null otherwise (D79).
 */
export function interruptedSession(
  session: SessionRecord,
  answers: readonly Pick<Review, 'cardKey' | 'answeredAt'>[],
  now: Date,
): InterruptedSession | null {
  const { id, questions, endedAt, startedAt } = session
  if (!questions || endedAt !== undefined || studyDay(startedAt) !== studyDay(now)) return null
  const answered = new Set(answers.map((answer) => answer.cardKey))
  // Answers are saved in question order: the answered questions come first.
  const position = questions.findIndex((question) => !answered.has(question.cardKey))
  if (position !== -1) return { kind: 'resumable', session: { id, questions, position } }
  const lastAnsweredAt = Math.max(...answers.map((answer) => answer.answeredAt.getTime()))
  return { kind: 'answered', lastAnsweredAt: new Date(lastAnsweredAt) }
}

/** (number of L+ + 0.5 × number of Q+) / number of questions × 20, `regles.md` §11. */
export function sessionScore(paths: readonly AnswerPath[]): number {
  if (paths.length === 0) throw new Error('A session without answers has no score')
  const points =
    paths.filter((path) => path === 'L+').length + paths.filter((path) => path === 'Q+').length / 2
  // Multiplying first keeps exact scores exact: 3.5 × 20 / 25 is 2.8, 3.5 / 25 × 20 is not.
  return (points * 20) / paths.length
}

/** The score as shown: one decimal at most, French style, « 16,7 / 20 » (D76). */
export function scoreText(score: number): string {
  return `${score.toLocaleString('fr-FR', { maximumFractionDigits: 1 })} / 20`
}
