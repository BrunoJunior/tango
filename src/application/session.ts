import {
  kanjiChoices,
  wordChoices,
  type MultipleChoice,
} from '../domain/learning/multiple-choice.ts'
import { knownWordsWithKanji } from '../domain/learning/known-words.ts'
import { answerPath, createReview, type SelfAssessment } from '../domain/learning/review.ts'
import { composeSession, shuffle, type SessionItem } from '../domain/learning/session.ts'
import type { Word } from '../domain/reference/word.ts'
import { loadCards, loadNotes, saveReview } from '../infrastructure/database.ts'
import { loadKanji, loadWords, type QuizKanji } from '../infrastructure/reference-data.ts'

export type { MultipleChoice, QuizKanji, Word }
export type { FuriganaSegment } from '../domain/reference/furigana.ts'
export { questionForm } from '../domain/reference/question-form.ts'
export { formatReading } from '../domain/reference/reading.ts'
export type { Claim, SelfAssessment } from '../domain/learning/review.ts'

/**
 * A question of the session, kanji or word, with the notes of its card and, for a kanji, the known
 * words that use it, both shown in the correction, and its choices, offered after "Pas sûr".
 */
export type QuizItem = SessionItem<QuizKanji, Word> & {
  readonly notes: readonly string[]
  readonly multipleChoice: MultipleChoice
  /** Empty for a word. */
  readonly knownWords: readonly Word[]
}

export interface Session {
  readonly id: string
  readonly items: readonly QuizItem[]
}

/**
 * Due reviews and new kanji and words, shuffled together; empty when nothing is due and the
 * quotas are used up. The cards are read once here: the statuses that unlock words are those at
 * session start (D63), and so are those of the known words shown with a kanji (D73). The choices
 * of each question are drawn here too, from the whole reference (D66).
 */
export async function startSession(now: Date): Promise<Session> {
  const [kanji, words, cards] = await Promise.all([loadKanji(), loadWords(), loadCards()])
  const selected = shuffle(composeSession(kanji, words, cards, now), Math.random)
  const notes = await loadNotes(selected.map((item) => item.cardKey))
  const cardNotes = (cardKey: string) =>
    notes.filter((note) => note.cardKey === cardKey).map((note) => note.text)
  const cardsByKey = new Map(cards.map((card) => [card.cardKey, card]))
  return {
    id: crypto.randomUUID(),
    items: selected.map((item) => ({
      ...item,
      notes: cardNotes(item.cardKey),
      multipleChoice:
        item.kind === 'kanji'
          ? kanjiChoices(item.kanji, kanji, Math.random)
          : wordChoices(item.word, words, Math.random),
      knownWords:
        item.kind === 'kanji' ? knownWordsWithKanji(item.kanji.character, words, cardsByKey) : [],
    })),
  }
}

export interface AnsweredQuestion {
  readonly sessionId: string
  readonly cardKey: string
  readonly assessment: SelfAssessment
  readonly typedAnswer: string
}

/** Saves the answer and reschedules its card right away, so a closed app loses nothing answered. */
export async function answerQuestion(question: AnsweredQuestion, now: Date): Promise<void> {
  await saveReview(
    createReview({
      cardKey: question.cardKey,
      sessionId: question.sessionId,
      path: answerPath(question.assessment),
      typedAnswer: question.typedAnswer,
      answeredAt: now,
    }),
  )
}
