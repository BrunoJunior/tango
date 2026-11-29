import { kanjiMeaningCardKey } from '../domain/learning/card-key.ts'
import { answerPath, createReview, type SelfAssessment } from '../domain/learning/review.ts'
import { composeSession, shuffle } from '../domain/learning/session.ts'
import { loadCards, saveReview } from '../infrastructure/database.ts'
import { loadKanji, type QuizKanji } from '../infrastructure/reference-data.ts'

export type { QuizKanji }
export type { Claim, SelfAssessment } from '../domain/learning/review.ts'

export interface Session {
  readonly id: string
  readonly kanji: readonly QuizKanji[]
}

/** Due reviews and new kanji, shuffled together; empty when nothing is due and the quota is used up. */
export async function startSession(now: Date): Promise<Session> {
  const [kanji, cards] = await Promise.all([loadKanji(), loadCards()])
  return { id: crypto.randomUUID(), kanji: shuffle(composeSession(kanji, cards, now), Math.random) }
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
