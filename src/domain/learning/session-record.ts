import type { MultipleChoice } from './multiple-choice.ts'
import type { AnswerPath } from './review.ts'
import { studyDay } from './study-day.ts'

/** Normal for now; "plus ratés" sessions come with the Stats sprint. */
export type SessionType = 'normal'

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

/** An interrupted session that can be resumed at `position`, its first unanswered question. */
export interface ResumableSession {
  readonly id: string
  readonly questions: readonly SessionQuestion[]
  readonly position: number
}

/**
 * The session as resumable: interrupted on the current study day, with its questions stored and
 * some of them still unanswered; null otherwise (D79).
 */
export function resumableSession(
  session: SessionRecord,
  answeredCardKeys: readonly string[],
  now: Date,
): ResumableSession | null {
  const { id, questions, endedAt, startedAt } = session
  if (!questions || endedAt !== undefined || studyDay(startedAt) !== studyDay(now)) return null
  const answered = new Set(answeredCardKeys)
  // Answers are saved in question order: the answered questions come first.
  const position = questions.findIndex((question) => !answered.has(question.cardKey))
  return position === -1 ? null : { id, questions, position }
}

/** (number of L+ + 0.5 × number of Q+) / number of questions × 20, `regles.md` §11. */
export function sessionScore(paths: readonly AnswerPath[]): number {
  if (paths.length === 0) throw new Error('A session without answers has no score')
  const points =
    paths.filter((path) => path === 'L+').length + paths.filter((path) => path === 'Q+').length / 2
  // Multiplying first keeps exact scores exact: 3.5 × 20 / 25 is 2.8, 3.5 / 25 × 20 is not.
  return (points * 20) / paths.length
}
