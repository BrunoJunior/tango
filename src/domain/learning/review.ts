/** How the learner reached the answer: free recall right/wrong, multiple choice right/wrong, or "I don't know". */
export type AnswerPath = 'L+' | 'L-' | 'Q+' | 'Q-' | '?'

/** FSRS rating of an answer. Easy is never used. */
export type Rating = 'Again' | 'Hard' | 'Good'

const RATINGS: Readonly<Record<AnswerPath, Rating>> = {
  'L+': 'Good',
  'Q+': 'Hard',
  'L-': 'Again',
  'Q-': 'Again',
  '?': 'Again',
}

export function rating(path: AnswerPath): Rating {
  return RATINGS[path]
}

/** One answer given on a card. */
export interface Review {
  readonly cardKey: string
  readonly sessionId: string
  readonly answeredAt: Date
  readonly path: AnswerPath
  readonly rating: Rating
  readonly typedAnswer?: string
}

/** First choice on a question: "Je sais", "Pas sûr" or "Je ne sais pas". */
export type Claim = 'know' | 'unsure' | 'dontKnow'

/**
 * What the learner declares: "Je sais" then right or wrong, "Pas sûr" then the right choice or a
 * wrong one, or "Je ne sais pas".
 */
export type SelfAssessment =
  { readonly claim: 'know' | 'unsure'; readonly wasRight: boolean } | { readonly claim: 'dontKnow' }

export function answerPath(assessment: SelfAssessment): AnswerPath {
  if (assessment.claim === 'dontKnow') return '?'
  if (assessment.claim === 'unsure') return assessment.wasRight ? 'Q+' : 'Q-'
  return assessment.wasRight ? 'L+' : 'L-'
}

/**
 * Builds a review rated from its answer path; a blank typed answer means nothing was typed, so it
 * is left out.
 */
export function createReview(
  input: Omit<Review, 'typedAnswer' | 'rating'> & { readonly typedAnswer: string },
): Review {
  const { typedAnswer, ...answer } = input
  const review = { ...answer, rating: rating(answer.path) }
  const trimmed = typedAnswer.trim()
  return trimmed === '' ? review : { ...review, typedAnswer: trimmed }
}
