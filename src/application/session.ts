import { kanjiMeaningCardKey } from '../domain/learning/card-key.ts'
import { answerPath, createReview, type SelfAssessment } from '../domain/learning/review.ts'
import { composeSession } from '../domain/learning/session.ts'
import { cardKeysReviewedToday, saveReview } from '../infrastructure/database.ts'
import { loadKanji, type QuizKanji } from '../infrastructure/reference-data.ts'

export type { QuizKanji }
export type { Claim, SelfAssessment } from '../domain/learning/review.ts'

export interface Session {
  readonly id: string
  readonly kanji: readonly QuizKanji[]
}

export async function startSession(now: Date): Promise<Session> {
  const [kanji, reviewedToday] = await Promise.all([loadKanji(), cardKeysReviewedToday(now)])
  return { id: crypto.randomUUID(), kanji: composeSession(kanji, reviewedToday) }
}

export interface AnsweredQuestion {
  readonly sessionId: string
  readonly character: string
  readonly assessment: SelfAssessment
  readonly typedAnswer: string
}

/** Saves the answer and reschedules its card right away, so a closed app loses nothing answered. */
export async function answerQuestion(question: AnsweredQuestion, now: Date): Promise<void> {
  await saveReview(
    createReview({
      cardKey: kanjiMeaningCardKey(question.character),
      sessionId: question.sessionId,
      path: answerPath(question.assessment),
      typedAnswer: question.typedAnswer,
      answeredAt: now,
    }),
  )
}
