import {
  kanjiChoices,
  wordChoices,
  type MultipleChoice,
} from '../domain/learning/multiple-choice.ts'
import { seenWordsWithKanji } from '../domain/learning/seen-words.ts'
import { answerPath, createReview, type SelfAssessment } from '../domain/learning/review.ts'
import {
  composeSession,
  resumedItems,
  sessionSize,
  shuffle,
  type SessionItem,
  type SessionSize,
} from '../domain/learning/session.ts'
import { interruptedSession, type ResumableSession } from '../domain/learning/session-record.ts'
import type { Card } from '../domain/learning/card.ts'
import type { Word } from '../domain/reference/word.ts'
import {
  abandonSession,
  addSession,
  finishSession,
  loadCards,
  loadLatestSession,
  loadNotes,
  loadSessionReviews,
  loadSettings,
  saveReview,
} from '../infrastructure/database.ts'
import { loadKanji, loadWords, type QuizKanji } from '../infrastructure/reference-data.ts'

export type { MultipleChoice, QuizKanji, ResumableSession, SessionSize, Word }
export type { FuriganaSegment } from '../domain/reference/furigana.ts'
export { questionForm } from '../domain/reference/question-form.ts'
export { formatReading } from '../domain/reference/reading.ts'
export type { Claim, SelfAssessment } from '../domain/learning/review.ts'
export { finishSession } from '../infrastructure/database.ts'

/**
 * A question of the session, kanji or word, with the notes of its card and, for a kanji, the seen
 * words that use it, both shown in the correction, and its choices, offered after "Pas sûr".
 */
export type QuizItem = SessionItem<QuizKanji, Word> & {
  readonly notes: readonly string[]
  readonly multipleChoice: MultipleChoice
  /** Empty for a word. */
  readonly seenWords: readonly Word[]
}

export interface Session {
  readonly id: string
  readonly items: readonly QuizItem[]
}

/**
 * Due reviews and new kanji and words, shuffled together, within the saved quotas and session
 * size (D88); empty when nothing is due and the quotas are used up. The cards are read once here: the statuses that unlock words are those at
 * session start (D63), and so are the seen words shown with a kanji (D73). The choices
 * of each question are drawn here too, from the whole reference (D66). A session with questions
 * is stored at once, with its questions and choices, without end or score until its last answer
 * (D75, D78).
 */
export async function startSession(now: Date): Promise<Session> {
  const [kanji, words, cards, settings] = await Promise.all([
    loadKanji(),
    loadWords(),
    loadCards(),
    loadSettings(),
  ])
  const composed = composeSession(kanji, words, cards, settings, now)
  const selected = shuffle(composed, Math.random).map((item) => ({
    ...item,
    multipleChoice:
      item.kind === 'kanji'
        ? kanjiChoices(item.kanji, kanji, Math.random)
        : wordChoices(item.word, words, Math.random),
  }))
  const session = { id: crypto.randomUUID(), items: await quizItems(selected, words, cards) }
  if (session.items.length > 0) {
    const questions = selected.map(({ cardKey, multipleChoice }) => ({ cardKey, multipleChoice }))
    await addSession({ id: session.id, type: 'normal', startedAt: now, questions })
  }
  return session
}

/**
 * Size of the session `startSession` would start now, from the same composition; reads only,
 * stores nothing (D87).
 */
export async function nextSessionSize(now: Date): Promise<SessionSize> {
  const [kanji, words, cards, settings] = await Promise.all([
    loadKanji(),
    loadWords(),
    loadCards(),
    loadSettings(),
  ])
  return sessionSize(kanji, words, cards, settings, now)
}

/**
 * The latest session to resume, if it was interrupted today with unanswered questions. One whose
 * questions are all answered, the app closed before its score, is finished at its last answer
 * instead (D79).
 */
export async function settleLatestSession(now: Date): Promise<ResumableSession | null> {
  const latest = await loadLatestSession()
  if (!latest) return null
  const interrupted = interruptedSession(latest, await loadSessionReviews(latest.id), now)
  if (interrupted?.kind === 'answered') await finishSession(latest.id, interrupted.lastAnsweredAt)
  return interrupted?.kind === 'resumable' ? interrupted.session : null
}

/**
 * The interrupted session again, every question in its stored order with its stored choices. Notes
 * and seen words are read anew: those of the current cards (D78). Null when a question is no
 * longer in the reference data: the session is abandoned, so that it never blocks (D79).
 */
export async function resumeSession({ id, questions }: ResumableSession): Promise<Session | null> {
  const [kanji, words, cards] = await Promise.all([loadKanji(), loadWords(), loadCards()])
  let items
  try {
    items = resumedItems(questions, kanji, words)
  } catch (cause) {
    console.error(cause)
    await abandonSession(id)
    return null
  }
  return { id, items: await quizItems(items, words, cards) }
}

/** Adds to each item the notes of its card and, for a kanji, its seen words (D73). */
async function quizItems(
  items: readonly (SessionItem<QuizKanji, Word> & { readonly multipleChoice: MultipleChoice })[],
  words: readonly Word[],
  cards: readonly Card[],
): Promise<QuizItem[]> {
  const notes = await loadNotes(items.map((item) => item.cardKey))
  const cardNotes = (cardKey: string) =>
    notes.filter((note) => note.cardKey === cardKey).map((note) => note.text)
  const cardsByKey = new Map(cards.map((card) => [card.cardKey, card]))
  return items.map((item) => ({
    ...item,
    notes: cardNotes(item.cardKey),
    seenWords:
      item.kind === 'kanji' ? seenWordsWithKanji(item.kanji.character, words, cardsByKey) : [],
  }))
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
