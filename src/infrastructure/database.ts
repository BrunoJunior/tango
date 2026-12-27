import { Dexie, type EntityTable, type Table } from 'dexie'
import type { RestoredData, UserData } from '../domain/backup/backup.ts'
import {
  restoreLastRating,
  reviewCard,
  type Card,
  type CardWithoutLastRating,
} from '../domain/card/card.ts'
import { isHistoryNote, type CardNote } from '../domain/card/card-note.ts'
import type { Review } from '../domain/card/review.ts'
import {
  isFinished,
  sessionScore,
  type FinishedSession,
  type SessionRecord,
} from '../domain/session/session-record.ts'
import type { StudyListEntry } from '../domain/session/session.ts'
import { withDefaults, type Settings } from '../domain/settings/settings.ts'
import type { WeightedScore } from '../domain/stats/average-score.ts'
import { studyDay } from '../domain/card/study-day.ts'

// The study day is computed once, when the review is saved (4 a.m. rollover, DST). Indexed: the
// daily charts read a range of days (D99).
interface StoredReview extends Review {
  readonly id: number
  readonly studyDay: string
}

interface StoredNote extends CardNote {
  readonly id: number
}

export const db = new Dexie('tango') as Dexie & {
  cards: EntityTable<Card, 'cardKey'>
  reviews: EntityTable<StoredReview, 'id'>
  notes: EntityTable<StoredNote, 'id'>
  sessions: EntityTable<SessionRecord, 'id'>
  studyList: EntityTable<StudyListEntry, 'cardKey'>
  /** A single record, under SETTINGS_KEY. */
  settings: Table<Settings, string>
}

const SETTINGS_KEY = 'settings'

db.version(1).stores({ reviews: '++id, studyDay' })
// Sprint 1 reviews carry no FSRS state: they are dropped, not migrated (D29).
// `due` is indexed for a range read of due cards; sessions read every card instead (D49).
db.version(2)
  .stores({ cards: 'cardKey, due' })
  .upgrade((transaction) => transaction.table('reviews').clear())
db.version(3).stores({ notes: '++id, cardKey' })
// Cards record their last rating from now on: restored from the latest review, or inferred from
// the interval for a card without review, such as one imported from the old progress file
// (D52, D58).
db.version(4)
  .stores({})
  .upgrade(async (transaction) => {
    const cards: CardWithoutLastRating[] = await transaction.table('cards').toArray()
    const reviews: StoredReview[] = await transaction.table('reviews').orderBy('id').toArray()
    await transaction.table('cards').bulkPut(restoreLastRating(cards, reviews))
  })
// Sessions are stored from now on; earlier ones are not rebuilt from their reviews (D75). Reviews
// are indexed by session to score one.
db.version(5).stores({ sessions: 'id', reviews: '++id, studyDay, sessionId' })
// Sessions are indexed by start, to find the latest one to resume; no data changes (D79, D80).
db.version(6).stores({ sessions: 'id, startedAt' })
// Settings are stored from now on, out-of-line under one key; no data changes. Until the first
// save, the defaults apply (D90).
db.version(7).stores({ settings: '' })
// The personal list is stored from now on, keyed by card; no data changes (D131).
db.version(8).stores({ studyList: 'cardKey' })
// Reviews are indexed by card, for the success rate of an item sheet; no data changes (D139).
db.version(9).stores({ reviews: '++id, studyDay, sessionId, cardKey' })

/**
 * Saves the review and reschedules its card, with the saved target retention, in one transaction:
 * neither is saved alone.
 */
export async function saveReview(review: Review): Promise<void> {
  await db.transaction('rw', db.cards, db.reviews, db.settings, async () => {
    const [card, { targetRetention }] = await Promise.all([
      db.cards.get(review.cardKey),
      loadSettings(),
    ])
    await db.cards.put(reviewCard(card, review, targetRetention))
    await db.reviews.add({ ...review, studyDay: studyDay(review.answeredAt) })
  })
}

/**
 * Stores a session as it starts, with its questions: no end and no score until its last answer
 * (D75, D78).
 */
export async function addSession(session: SessionRecord): Promise<void> {
  await db.sessions.add(session)
}

/**
 * Ends the session at its last answer and scores it from the reviews stored for it, in one
 * transaction; its questions, kept only to resume it, are dropped (D78). Returns the score.
 */
export function finishSession(sessionId: string, endedAt: Date): Promise<number> {
  return db.transaction('rw', db.sessions, db.reviews, async () => {
    const reviews = await db.reviews.where('sessionId').equals(sessionId).toArray()
    const score = sessionScore(reviews.map((review) => review.path))
    const session = await db.sessions.get(sessionId)
    if (!session) throw new Error(`No session ${sessionId} to finish`)
    // Not update(): its clone keeps a Date only if its constructor is the global Date seen when
    // Dexie loaded. Playwright's clock replaces that global, so the stored start date became {}.
    // A real browser keeps the native Date: get then put is only there for the e2e tests.
    const { id, type, startedAt } = session
    await db.sessions.put({ id, type, startedAt, endedAt, score })
    return score
  })
}

/** The session started last, if any. */
export function loadLatestSession(): Promise<SessionRecord | undefined> {
  return db.sessions.orderBy('startedAt').last()
}

/**
 * The last `count` finished sessions, latest first: the start index is walked back until enough
 * are found, interrupted ones skipped (D109).
 */
export function loadFinishedSessions(count: number): Promise<FinishedSession[]> {
  return db.sessions.orderBy('startedAt').reverse().filter(isFinished).limit(count).toArray()
}

/**
 * Every finished session's score and its number of answers, counted by the `sessionId` index
 * without reading the reviews: far cheaper than reading them all (D111).
 */
export function loadWeightedScores(): Promise<WeightedScore[]> {
  return db.transaction('r', db.sessions, db.reviews, async () => {
    const finished = (await db.sessions.toArray()).filter(isFinished)
    return Promise.all(
      finished.map(async ({ id, endedAt, score }) => ({
        endedAt,
        score,
        answers: await db.reviews.where('sessionId').equals(id).count(),
      })),
    )
  })
}

/** The reviews saved in the session. */
export function loadSessionReviews(sessionId: string): Promise<Review[]> {
  return db.reviews.where('sessionId').equals(sessionId).toArray()
}

/**
 * Drops the questions of an interrupted session that cannot be rebuilt: it stays interrupted and
 * is never offered again (D79).
 */
export async function abandonSession(sessionId: string): Promise<void> {
  await db.transaction('rw', db.sessions, async () => {
    const session = await db.sessions.get(sessionId)
    if (!session) throw new Error(`No session ${sessionId} to abandon`)
    const { id, type, startedAt } = session
    await db.sessions.put({ id, type, startedAt })
  })
}

/**
 * The saved settings, or the defaults until the first save (D90); a setting added since the last
 * save gets its default (D104, D117).
 */
export async function loadSettings(): Promise<Settings> {
  return withDefaults(await db.settings.get(SETTINGS_KEY))
}

export async function saveSettings(settings: Settings): Promise<void> {
  await db.settings.put(settings, SETTINGS_KEY)
}

/** Every stored card: session composition filters them in the domain (D49). */
export function loadCards(): Promise<Card[]> {
  return db.cards.toArray()
}

/**
 * The reviews of the given consecutive study days (`YYYY-MM-DD`, oldest first), read by the index
 * as one key range: faster than one key per day (D99).
 */
export function loadReviewsOn(days: readonly string[]): Promise<Review[]> {
  return db.reviews.where('studyDay').between(days[0], days.at(-1), true, true).toArray()
}

/**
 * The answers of the study day (`YYYY-MM-DD`) given in normal sessions: those the daily review
 * limit counts, not those of most failed sessions (D127).
 */
export function countNormalAnswersOn(day: string): Promise<number> {
  return db.transaction('r', db.reviews, db.sessions, async () => {
    const reviews = await db.reviews.where('studyDay').equals(day).toArray()
    const sessionIds = [...new Set(reviews.map((review) => review.sessionId))]
    const sessions = await db.sessions.bulkGet(sessionIds)
    const normal = new Set(sessionIds.filter((_, index) => sessions[index]?.type === 'normal'))
    return reviews.filter((review) => normal.has(review.sessionId)).length
  })
}

/** Reviews of the given cards, read by the index in one go (D139). */
export function loadCardReviews(cardKeys: readonly string[]): Promise<Review[]> {
  return db.reviews.where('cardKey').anyOf(cardKeys).toArray()
}

/** Notes of the given cards, in insertion order. */
export function loadNotes(cardKeys: readonly string[]): Promise<CardNote[]> {
  return db.notes.where('cardKey').anyOf(cardKeys).sortBy('id')
}

/**
 * Replaces the personal note of the card, its history notes kept (D115): an empty text only
 * deletes it.
 */
export async function savePersonalNote(cardKey: string, text: string): Promise<void> {
  await db.transaction('rw', db.notes, async () => {
    await db.notes
      .where('cardKey')
      .equals(cardKey)
      .filter((note) => !isHistoryNote(note.text))
      .delete()
    if (text) await db.notes.add({ cardKey, text })
  })
}

/**
 * Adds the card to the personal list; one already there keeps the date it was first added (D131).
 */
export async function addToStudyList(cardKey: string, addedAt: Date): Promise<void> {
  await db.transaction('rw', db.studyList, async () => {
    if (!(await db.studyList.get(cardKey))) await db.studyList.add({ cardKey, addedAt })
  })
}

export async function removeFromStudyList(cardKey: string): Promise<void> {
  await db.studyList.delete(cardKey)
}

export function loadStudyListEntries(): Promise<StudyListEntry[]> {
  return db.studyList.toArray()
}

/** Those of the given cards that are in the personal list, read in one go. */
export async function loadStudyListKeys(cardKeys: readonly string[]): Promise<Set<string>> {
  const entries = await db.studyList.bulkGet([...cardKeys])
  return new Set(entries.flatMap((entry) => entry?.cardKey ?? []))
}

/**
 * Whether any card, review, note, session or personal list entry is stored: an import must then
 * ask before replacing it (D45). Settings alone do not count (D91).
 */
export async function hasUserData(): Promise<boolean> {
  const counts = await Promise.all(
    [db.cards, db.reviews, db.notes, db.sessions, db.studyList].map((table) => table.count()),
  )
  return counts.some((count) => count > 0)
}

/**
 * Every user table without its ids and study days; reviews and notes in insertion order, sessions
 * by start, the list by date added, settings as loadSettings gives them.
 */
export function loadUserData(): Promise<UserData> {
  const tables = [db.cards, db.reviews, db.notes, db.sessions, db.studyList, db.settings]
  return db.transaction('r', tables, async () => {
    const [cards, reviews, notes, sessions, studyList, settings] = await Promise.all([
      db.cards.toArray(),
      db.reviews.orderBy('id').toArray(),
      db.notes.orderBy('id').toArray(),
      db.sessions.toArray(),
      loadStudyListEntries(),
      loadSettings(),
    ])
    return {
      cards,
      reviews: reviews.map(toReview),
      notes: notes.map(({ cardKey, text }) => ({ cardKey, text })),
      sessions: sessions.sort((a, b) => a.startedAt.getTime() - b.startedAt.getTime()),
      studyList: studyList.sort((a, b) => a.addedAt.getTime() - b.addedAt.getTime()),
      settings,
    }
  })
}

/**
 * Replaces all user data in one transaction: on failure, the previous data stays untouched. The
 * study day of each review is derived as when it was first saved (D39). The settings given replace
 * the saved ones; the others stay: a backup from before the settings has none (D91), a version 4
 * backup has no fr_jp quota (D104), a version 4 or 5 backup no theme (D107), a version 4 to 6
 * backup no reading quota (D117), a version 4 to 7 backup no daily review limit (D127), a version
 * 1 to 8 backup an empty personal list (D131). Without a saved reading quota either, it starts at
 * the words quota of the backup, not at the saved one.
 */
export async function replaceUserData({
  cards,
  reviews,
  notes,
  sessions,
  studyList,
  settings,
}: RestoredData): Promise<void> {
  const tables = [db.cards, db.reviews, db.notes, db.sessions, db.studyList]
  await db.transaction('rw', [...tables, db.settings], async () => {
    await Promise.all(tables.map((table) => table.clear()))
    await db.cards.bulkAdd(cards)
    await db.reviews.bulkAdd(
      reviews.map((review) => ({ ...review, studyDay: studyDay(review.answeredAt) })),
    )
    await db.notes.bulkAdd(notes)
    await db.sessions.bulkAdd(sessions)
    await db.studyList.bulkAdd(studyList)
    // The saved record as stored, not as loadSettings fills it in, so that withDefaults reads the
    // words quota of the backup.
    if (settings) {
      await saveSettings(withDefaults({ ...(await db.settings.get(SETTINGS_KEY)), ...settings }))
    }
  })
}

function toReview({
  cardKey,
  sessionId,
  answeredAt,
  path,
  rating,
  typedAnswer,
}: StoredReview): Review {
  const review = { cardKey, sessionId, answeredAt, path, rating }
  return typedAnswer === undefined ? review : { ...review, typedAnswer }
}
