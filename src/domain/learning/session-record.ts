import type { AnswerPath } from './review.ts'

/** Normal for now; "plus ratés" sessions come with the Stats sprint. */
export type SessionType = 'normal'

/**
 * A session as stored: written when it starts, then given its end and score when its last answer
 * is saved. An interrupted session keeps neither (D75).
 */
export interface SessionRecord {
  readonly id: string
  readonly type: SessionType
  readonly startedAt: Date
  readonly endedAt?: Date
  /** Exact score out of 20; rounded for display only (D76). */
  readonly score?: number
}

/** (number of L+ + 0.5 × number of Q+) / number of questions × 20, `regles.md` §11. */
export function sessionScore(paths: readonly AnswerPath[]): number {
  if (paths.length === 0) throw new Error('A session without answers has no score')
  const points =
    paths.filter((path) => path === 'L+').length + paths.filter((path) => path === 'Q+').length / 2
  // Multiplying first keeps exact scores exact: 3.5 × 20 / 25 is 2.8, 3.5 / 25 × 20 is not.
  return (points * 20) / paths.length
}
