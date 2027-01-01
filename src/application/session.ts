import {
  japaneseChoices,
  kanjiChoices,
  readingChoices,
  wordChoices,
  type MultipleChoice,
} from '../domain/session/multiple-choice.ts'
import { seenWordsWithKanji } from '../domain/session/seen-words.ts'
import { isWrongScript, matchesJapanese, matchesMeanings } from '../domain/session/typed-answer.ts'
import { answerPath, createReview, type SelfAssessment } from '../domain/card/review.ts'
import {
  composeSession,
  mostFailedItems,
  newItemsToday,
  resumedItems,
  sessionSize,
  shuffle,
  studyListItems,
  type FailedItem,
  type SessionItem,
  type SessionSize,
  type WordFacet,
} from '../domain/session/session.ts'
import {
  interruptedSession,
  sessionScore,
  type ResumableSession,
  type SessionType,
} from '../domain/session/session-record.ts'
import type { Card } from '../domain/card/card.ts'
import { cardStatus, type Status } from '../domain/card/status.ts'
import { successByCard, type AnswerSuccess } from '../domain/card/answer-success.ts'
import { isHistoryNote, personalNote } from '../domain/card/card-note.ts'
import type { Word } from '../domain/reference/word.ts'
import { frenchQuestion, type FrenchQuestion } from '../domain/reference/question-form.ts'
import { studyDay } from '../domain/card/study-day.ts'
import {
  abandonSession,
  addSession,
  countNormalAnswersOn,
  finishSession,
  loadCardReviews,
  loadCards,
  loadLatestSession,
  loadNotes,
  loadSessionReviews,
  loadSettings,
  loadStudyListEntries,
  loadStudyListKeys,
  saveReview,
} from '../infrastructure/database.ts'
import { loadKanji, loadWords, type QuizKanji } from '../infrastructure/reference-data.ts'

export type { FrenchQuestion, MultipleChoice, QuizKanji, ResumableSession, SessionSize, Word }
export type { FuriganaSegment } from '../domain/reference/furigana.ts'
export { questionForm, readingQuestion } from '../domain/reference/question-form.ts'
export { formatReading } from '../domain/reference/reading.ts'
export { scoreText } from '../domain/session/session-record.ts'
export type { Claim, SelfAssessment } from '../domain/card/review.ts'
export type { Status } from '../domain/card/status.ts'
export type { AnswerSuccess } from '../domain/card/answer-success.ts'
export { studyDayEnd } from '../domain/card/study-day.ts'
export type { WordFacet } from '../domain/session/session.ts'
export {
  addToStudyList,
  finishSession,
  removeFromStudyList,
  savePersonalNote,
} from '../infrastructure/database.ts'
export { NOTE_MAX_LENGTH, personalNoteText } from '../domain/card/card-note.ts'

/**
 * A kanji or a word with what its detail shows besides the reference: the notes of its card (D115)
 * and, for a kanji, the seen words that use it (D73); for a fr_jp word, what its question shows (D101).
 */
export type DetailedItem = SessionItem<QuizKanji, Word> & ItemDetails

interface ItemDetails {
  /** Of the card, at the time the details are read (regles.md §11). */
  readonly status: Status
  /** The history notes of the card, never edited (D54). */
  readonly notes: readonly string[]
  /** Empty without one. */
  readonly personalNote: string
  /** Empty for a word. */
  readonly seenWords: readonly Word[]
  /** Null but for a fr_jp word. */
  readonly frenchQuestion: FrenchQuestion | null
  /** The card is in the personal list (D131). */
  readonly inStudyList: boolean
  /** Next review of the card; null without one, never answered (D139). */
  readonly due: Date | null
  /** Of the answers given in Tango; null without any, such as an imported card (D139). */
  readonly success: AnswerSuccess | null
}

/** A question of the session, with its details, shown in the correction, and its choices. */
export type QuizItem = DetailedItem & { readonly multipleChoice: MultipleChoice }

/** A most failed item, with its lapses, reviews, lapse rate, status and details (D96, D123). */
export type MostFailedItem = FailedItem<QuizKanji, Word> & DetailedItem

export interface Session {
  readonly id: string
  readonly items: readonly QuizItem[]
  /** A practice on the personal list: answers checked and scored, never saved (D150). */
  readonly practice?: true
}

/**
 * Due reviews and new kanji, words, fr_jp and reading items, shuffled together, within the saved
 * quotas, daily review limit and session size (D88, D102, D117, D127); empty when nothing is due
 * and the quotas are used up, or when the answers of the day reach the limit.
 * The cards are read once here: the statuses that unlock words are those at session start (D63),
 * and so are the seen words shown with a kanji (D73).
 */
export async function startSession(now: Date): Promise<Session> {
  const [kanji, words, cards, settings, answeredToday] = await Promise.all([
    loadKanji(),
    loadWords(),
    loadCards(),
    loadSettings(),
    countNormalAnswersOn(studyDay(now)),
  ])
  const composed = composeSession(kanji, words, cards, settings, answeredToday, now)
  return beginSession('normal', shuffle(composed, Math.random), { kanji, words, cards }, now)
}

/**
 * A session on the most failed items, in the order of the list on the Stats screen, within the
 * maximum session size; no new item, so no daily quota used (D96), and out of the daily review
 * limit (D127). Empty when nothing was ever forgotten. Stored and resumed like any session.
 */
export async function startMostFailedSession(now: Date): Promise<Session> {
  const [kanji, words, cards, settings] = await Promise.all([
    loadKanji(),
    loadWords(),
    loadCards(),
    loadSettings(),
  ])
  const failed = mostFailedItems(kanji, words, cards, settings.maxSessionQuestions, now)
  return beginSession('mostFailed', failed, { kanji, words, cards }, now)
}

/**
 * The most failed items, those `startMostFailedSession` would ask now, in the same order, with
 * their details; reads only (D96).
 */
export async function loadMostFailed(now: Date): Promise<MostFailedItem[]> {
  const [kanji, words, cards, settings] = await Promise.all([
    loadKanji(),
    loadWords(),
    loadCards(),
    loadSettings(),
  ])
  const failed = mostFailedItems(kanji, words, cards, settings.maxSessionQuestions, now)
  return detailedItems(failed, words, cards)
}

/** Refused start: a session interrupted today can be resumed, one session at a time (D79). */
export class SessionInProgressError extends Error {
  constructor() {
    super('A session can be resumed: one session at a time')
    this.name = 'SessionInProgressError'
  }
}

/**
 * Draws the choices of each item, in its order (D66), then stores the session if it has questions,
 * with its questions and choices, without end or score until its last answer (D75, D78). Refused
 * while another session can be resumed, whatever screen starts it (D79).
 */
async function beginSession(
  type: SessionType,
  items: readonly SessionItem<QuizKanji, Word>[],
  {
    kanji,
    words,
    cards,
  }: {
    readonly kanji: readonly QuizKanji[]
    readonly words: readonly Word[]
    readonly cards: readonly Card[]
  },
  now: Date,
): Promise<Session> {
  if (await settleLatestSession(now)) throw new SessionInProgressError()
  const selected = withChoices(items, kanji, words)
  const session = { id: crypto.randomUUID(), items: await detailedItems(selected, words, cards) }
  if (session.items.length > 0) {
    const questions = selected.map(({ cardKey, multipleChoice }) => ({ cardKey, multipleChoice }))
    await addSession({ id: session.id, type, startedAt: now, questions })
  }
  return session
}

/**
 * Every item of the personal list, shuffled, with its choices: a practice, stored nowhere, so
 * neither blocked by a resumable session nor blocking one; its score is `practiceScore` (D150).
 */
export async function startStudyListPractice(): Promise<Session> {
  const [kanji, words, cards, entries] = await Promise.all([
    loadKanji(),
    loadWords(),
    loadCards(),
    loadStudyListEntries(),
  ])
  const items = withChoices(
    shuffle(studyListItems(entries, kanji, words), Math.random),
    kanji,
    words,
  )
  return {
    id: crypto.randomUUID(),
    items: await detailedItems(items, words, cards),
    practice: true,
  }
}

/** The score out of 20 of a practice, from its answers, as a session's; stored nowhere (D150). */
export function practiceScore(assessments: readonly SelfAssessment[]): number {
  return sessionScore(assessments.map(answerPath))
}

/** Draws the choices of each item from the whole reference (D66). */
function withChoices(
  items: readonly SessionItem<QuizKanji, Word>[],
  kanji: readonly QuizKanji[],
  words: readonly Word[],
) {
  return items.map((item) => ({
    ...item,
    multipleChoice:
      item.kind === 'kanji'
        ? kanjiChoices(item.kanji, kanji, Math.random)
        : item.facet === 'fr_jp'
          ? japaneseChoices(item.word, words, Math.random)
          : item.facet === 'reading'
            ? readingChoices(item.word, words, Math.random)
            : wordChoices(item.word, words, Math.random),
  }))
}

/** Items of each kind: kanji, then words by facet (D128). */
export type KindCounts = Readonly<Record<'kanji' | WordFacet, number>>

/**
 * What home shows of the session to start, its questions by kind, and of the new items of the day
 * (D87, D128), and of the personal list (D131).
 */
export type HomeCounts = SessionSize & {
  readonly session: KindCounts
  readonly newToday: KindCounts
  readonly studyList: KindCounts
}

/**
 * Size of the session `startSession` would start now and its questions by kind, from the same
 * composition, and the new items still offered today, from the same reads; reads only, stores
 * nothing (D87, D128). The personal list is counted by the same read, with no effect on the
 * session (D131).
 */
export async function loadHomeCounts(now: Date): Promise<HomeCounts> {
  const [kanji, words, cards, settings, answeredToday, entries] = await Promise.all([
    loadKanji(),
    loadWords(),
    loadCards(),
    loadSettings(),
    countNormalAnswersOn(studyDay(now)),
    loadStudyListEntries(),
  ])
  const read = [kanji, words, cards, settings, answeredToday, now] as const
  return {
    ...sessionSize(...read),
    session: kindCounts(composeSession(...read)),
    newToday: kindCounts(newItemsToday(...read)),
    studyList: kindCounts(studyListItems(entries, kanji, words)),
  }
}

function kindCounts(items: readonly SessionItem<QuizKanji, Word>[]): KindCounts {
  const counts = { kanji: 0, jp_fr: 0, fr_jp: 0, reading: 0 }
  for (const item of items) counts[item.kind === 'kanji' ? 'kanji' : item.facet]++
  return counts
}

/**
 * The new items still offered today, those counted by `loadHomeCounts`, in priority order, with
 * their details; reads only (D128).
 */
export async function loadNewItemsToday(now: Date): Promise<DetailedItem[]> {
  const [kanji, words, cards, settings, answeredToday] = await Promise.all([
    loadKanji(),
    loadWords(),
    loadCards(),
    loadSettings(),
    countNormalAnswersOn(studyDay(now)),
  ])
  const items = newItemsToday(kanji, words, cards, settings, answeredToday, now)
  return detailedItems(items, words, cards)
}

/**
 * The items of the personal list, the most recently added first, with their details; reads only
 * (D131).
 */
export async function loadStudyList(): Promise<DetailedItem[]> {
  const [kanji, words, cards, entries] = await Promise.all([
    loadKanji(),
    loadWords(),
    loadCards(),
    loadStudyListEntries(),
  ])
  return detailedItems(studyListItems(entries, kanji, words), words, cards)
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
  return { id, items: await detailedItems(items, words, cards) }
}

/**
 * Adds to each item its status and the notes of its card and, for a kanji, its seen words (D73);
 * for a fr_jp word, what its question shows (D101); whether its card is in the personal list
 * (D131); its next review and its success (D139).
 */
export async function detailedItems<T extends SessionItem<QuizKanji, Word>>(
  items: readonly T[],
  words: readonly Word[],
  cards: readonly Card[],
): Promise<(T & ItemDetails)[]> {
  const cardKeys = items.map((item) => item.cardKey)
  const [notes, listed, reviews] = await Promise.all([
    loadNotes(cardKeys),
    loadStudyListKeys(cardKeys),
    loadCardReviews(cardKeys),
  ])
  const success = successByCard(reviews)
  const cardNotes = (cardKey: string) =>
    notes.filter((note) => note.cardKey === cardKey).map((note) => note.text)
  const cardsByKey = new Map(cards.map((card) => [card.cardKey, card]))
  return items.map((item) => ({
    ...item,
    status: cardStatus(cardsByKey.get(item.cardKey)),
    notes: cardNotes(item.cardKey).filter(isHistoryNote),
    personalNote: personalNote(cardNotes(item.cardKey)),
    seenWords:
      item.kind === 'kanji' ? seenWordsWithKanji(item.kanji.character, words, cardsByKey) : [],
    frenchQuestion:
      item.kind === 'word' && item.facet === 'fr_jp' ? frenchQuestion(item.word, words) : null,
    inStudyList: listed.has(item.cardKey),
    due: cardsByKey.get(item.cardKey)?.due ?? null,
    success: success.get(item.cardKey) ?? null,
  }))
}

/**
 * Whether the answer typed on a question is one of its meanings or of its translation (D100), or,
 * for a fr_jp word, its kanji form or its reading (D101), or, for a reading, the reading (D117).
 */
export function typedAnswerMatches(item: QuizItem, typedAnswer: string): boolean {
  if (item.kind === 'kanji') return matchesMeanings(typedAnswer, item.kanji.meanings)
  const { kanjiForm, reading, translation } = item.word
  if (item.facet === 'reading') return matchesJapanese(typedAnswer, [reading])
  return item.facet === 'fr_jp'
    ? matchesJapanese(typedAnswer, kanjiForm === null ? [reading] : [kanjiForm, reading])
    : matchesMeanings(typedAnswer, [translation])
}

/**
 * What the question expects, when the typed answer is in the wrong script (D143): "Je sais" then
 * neither saves nor corrects it. Null otherwise.
 */
export function wrongScriptMessage(item: QuizItem, typedAnswer: string): string | null {
  if (item.kind === 'kanji') {
    return isWrongScript(typedAnswer, 'french') ? 'Sens en français attendu' : null
  }
  if (item.facet === 'reading') {
    return isWrongScript(typedAnswer, 'reading') ? 'Lecture attendue' : null
  }
  if (item.facet === 'fr_jp') {
    return isWrongScript(typedAnswer, 'japanese') ? 'Traduction en japonais attendue' : null
  }
  return isWrongScript(typedAnswer, 'french') ? 'Traduction en français attendue' : null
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
