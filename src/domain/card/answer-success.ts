import { rating, type Review } from './review.ts'

/** Answers of a card not rated Again, out of all its answers given in Tango (D139). */
export interface AnswerSuccess {
  readonly right: number
  readonly answers: number
}

/**
 * The success of each card with answers, the inverse of the daily error rate (D99): `L+` and `Q+`
 * are right. The rating is derived from the path: a restored backup may carry another one.
 */
export function successByCard(
  reviews: readonly Pick<Review, 'cardKey' | 'path'>[],
): Map<string, AnswerSuccess> {
  const success = new Map<string, AnswerSuccess>()
  for (const { cardKey, path } of reviews) {
    const { right, answers } = success.get(cardKey) ?? { right: 0, answers: 0 }
    success.set(cardKey, {
      right: right + (rating(path) === 'Again' ? 0 : 1),
      answers: answers + 1,
    })
  }
  return success
}
