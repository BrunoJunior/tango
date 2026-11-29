/** How the learner reached the answer: free recall right/wrong, multiple choice right/wrong, or "I don't know". */
export type AnswerPath = 'L+' | 'L-' | 'Q+' | 'Q-' | '?'

/** One answer given on a card. */
export interface Review {
  readonly cardKey: string
  readonly sessionId: string
  readonly answeredAt: Date
  readonly path: AnswerPath
  readonly typedAnswer?: string
}
