import { kanjiMeaningCardKey } from '../domain/learning/card-key.ts'
import { answerPath, createReview, type SelfAssessment } from '../domain/learning/review.ts'
import { composeSession, shuffle } from '../domain/learning/session.ts'
import { loadCards, loadNotes, saveReview } from '../infrastructure/database.ts'
import { loadKanji, type QuizKanji } from '../infrastructure/reference-data.ts'

export type { QuizKanji }
export type { Claim, SelfAssessment } from '../domain/learning/review.ts'

/** A kanji of the session, with the notes of its card, shown in the correction. */
export interface SessionKanji extends QuizKanji {
  readonly notes: readonly string[]
}

export interface Session {
  readonly id: string
  readonly kanji: readonly SessionKanji[]
}

/** Due reviews and new kanji, shuffled together; empty when nothing is due and the quota is used up. */
export async function startSession(now: Date): Promise<Session> {
  const [kanji, cards] = await Promise.all([loadKanji(), loadCards()])
  const selected = shuffle(composeSession(kanji, cards, now), Math.random)
  const notes = await loadNotes(selected.map((entry) => kanjiMeaningCardKey(entry.character)))
  const kanjiNotes = (entry: QuizKanji) =>
    notes
      .filter((note) => note.cardKey === kanjiMeaningCardKey(entry.character))
      .map((note) => note.text)
  return {
    id: crypto.randomUUID(),
    kanji: selected.map((entry) => ({ ...entry, notes: kanjiNotes(entry) })),
  }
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
