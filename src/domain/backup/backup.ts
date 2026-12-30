// The backup file: every user table, so that a lost or reset phone loses nothing. Reference data
// is never in it (D20). The file crosses a boundary: any deviation throws a French message naming
// the entry, and nothing it holds reaches the database unchecked (D56).
import {
  restoreLastRating,
  type Card,
  type CardState,
  type CardWithoutLastRating,
} from '../card/card.ts'
import { isCardKey } from '../card/card-key.ts'
import { isHistoryNote, NOTE_MAX_LENGTH, type CardNote } from '../card/card-note.ts'
import type { AnswerPath, Rating, Review } from '../card/review.ts'
import type { SessionRecord, SessionType } from '../session/session-record.ts'
import type { StudyListEntry } from '../session/session.ts'
import { checkSettings, DEFAULT_SETTINGS, type Settings } from '../settings/settings.ts'
import { studyDay } from '../card/study-day.ts'
import { isRecord, withEntryName } from './validation.ts'

/** Every user table. Ids and study days are left out: they are regenerated on import. */
export interface UserData {
  readonly cards: readonly Card[]
  readonly reviews: readonly Review[]
  readonly notes: readonly CardNote[]
  readonly sessions: readonly SessionRecord[]
  readonly studyList: readonly StudyListEntry[]
  readonly settings: Settings
}

/**
 * What a backup file restores: the settings it holds, the stored ones stay for the others; none in
 * a file from before them (D91), no fr_jp quota in a version 4 file (D104), no theme in a version 4
 * or 5 file (D107), no reading quota in a version 4 to 6 file (D117), no daily review limit in a
 * version 4 to 7 file (D127). The list is always restored, empty for a file from before it (D131).
 */
export type RestoredData = Omit<UserData, 'settings'> & { readonly settings?: Partial<Settings> }

/**
 * Largest backup file read, and largest decompressed content of a gzip one: a bigger one is
 * refused before reading it whole, which would freeze or crash the tab (D146).
 */
export const BACKUP_MAX_BYTES = 20 * 1024 * 1024

const BACKUP_VERSION = 9
// Version 1 cards have no last rating: it is restored as the database upgrade does (D58).
const VERSION_WITHOUT_LAST_RATING = 1
// Versions 1 and 2 predate stored sessions: they restore none (D77).
const VERSION_WITHOUT_SESSIONS = 2
// Versions 1 to 3 predate the settings: they leave the stored ones as they are (D91).
const VERSION_WITHOUT_SETTINGS = 3
// Version 4 predates the fr_jp quota: the stored one stays (D104).
const VERSION_WITHOUT_FR_JP_QUOTA = 4
// Version 5 predates the theme: the stored one stays (D107).
const VERSION_WITHOUT_THEME = 5
// Version 6 predates the reading quota: the stored one stays (D117).
const VERSION_WITHOUT_READING_QUOTA = 6
// Version 7 predates the daily review limit: the stored one stays (D127).
const VERSION_WITHOUT_REVIEW_LIMIT = 7
// Version 8 predates the personal list: it restores an empty one (D131).
const VERSION_WITHOUT_STUDY_LIST = 8
const ROOT_KEYS = ['version', 'exportedAt', 'cards', 'reviews', 'notes']
const SESSION_TYPES: readonly SessionType[] = ['normal', 'mostFailed']
const CARD_STATES: readonly CardState[] = ['new', 'learning', 'review', 'relearning']
const ANSWER_PATHS: readonly AnswerPath[] = ['L+', 'L-', 'Q+', 'Q-', '?']
const RATINGS: readonly Rating[] = ['Again', 'Hard', 'Good']

/**
 * The backup file content; dates are written in ISO form, in UTC, to the millisecond. The questions
 * stored to resume a session are left out (D80).
 */
export function serializeBackup(userData: UserData, exportedAt: Date): string {
  const sessions = userData.sessions.map(({ id, type, startedAt, endedAt, score }) => ({
    id,
    type,
    startedAt,
    endedAt,
    score,
  }))
  return JSON.stringify({ version: BACKUP_VERSION, exportedAt, ...userData, sessions })
}

/** The exported file is gzip compressed (D146). */
export function backupFileName(exportedAt: Date): string {
  return `tango-backup-${studyDay(exportedAt)}.json.gz`
}

/** Checks the whole backup file read by JSON.parse and turns it back into user data. */
export function parseBackup(data: unknown): RestoredData {
  if (!isRecord(data)) throw new Error('le fichier doit contenir un objet JSON')
  const { version } = data
  if (
    version !== VERSION_WITHOUT_LAST_RATING &&
    version !== VERSION_WITHOUT_SESSIONS &&
    version !== VERSION_WITHOUT_SETTINGS &&
    version !== VERSION_WITHOUT_FR_JP_QUOTA &&
    version !== VERSION_WITHOUT_THEME &&
    version !== VERSION_WITHOUT_READING_QUOTA &&
    version !== VERSION_WITHOUT_REVIEW_LIMIT &&
    version !== VERSION_WITHOUT_STUDY_LIST &&
    version !== BACKUP_VERSION
  ) {
    throw new Error(`version 1, 2, 3, 4, 5, 6, 7, 8 ou 9 attendue, trouvée « ${String(version)} »`)
  }
  field(data, 'exportedAt', isoDate)
  const withSettings =
    version === VERSION_WITHOUT_FR_JP_QUOTA ||
    version === VERSION_WITHOUT_THEME ||
    version === VERSION_WITHOUT_READING_QUOTA ||
    version === VERSION_WITHOUT_REVIEW_LIMIT ||
    version === VERSION_WITHOUT_STUDY_LIST ||
    version === BACKUP_VERSION
  const withSessions = version === VERSION_WITHOUT_SETTINGS || withSettings
  const withStudyList = version === BACKUP_VERSION
  rejectUnexpectedKey(data, [
    ...ROOT_KEYS,
    ...(withSessions ? ['sessions'] : []),
    ...(withSettings ? ['settings'] : []),
    ...(withStudyList ? ['studyList'] : []),
  ])
  const reviews = entries(data, 'reviews', 'révision', parseReview)
  const cards =
    version === VERSION_WITHOUT_LAST_RATING
      ? restoreLastRating(entries(data, 'cards', 'carte', parseCardWithoutLastRating), reviews)
      : entries(data, 'cards', 'carte', parseCard)
  rejectDuplicate(
    'carte',
    cards.map((card) => card.cardKey),
  )
  const sessions = withSessions ? entries(data, 'sessions', 'session', parseSession) : []
  rejectDuplicate(
    'session',
    sessions.map((session) => session.id),
  )
  const studyList = withStudyList
    ? entries(data, 'studyList', 'carte de la liste', parseListed)
    : []
  rejectDuplicate(
    'carte de la liste',
    studyList.map((listed) => listed.cardKey),
  )
  const restored = {
    cards,
    reviews,
    notes: entries(data, 'notes', 'note', parseNote),
    sessions,
    studyList,
  }
  if (!withSettings) return restored
  const missing: readonly (keyof Settings)[] =
    version === VERSION_WITHOUT_FR_JP_QUOTA
      ? ['dailyNewFrJp', 'theme', 'dailyNewReading', 'dailyMaxReviews']
      : version === VERSION_WITHOUT_THEME
        ? ['theme', 'dailyNewReading', 'dailyMaxReviews']
        : version === VERSION_WITHOUT_READING_QUOTA
          ? ['dailyNewReading', 'dailyMaxReviews']
          : version === VERSION_WITHOUT_REVIEW_LIMIT
            ? ['dailyMaxReviews']
            : []
  const settings = field(data, 'settings', (value) => parseSettings(value, missing))
  return { ...restored, settings }
}

// The settings the file version predates are filled in only to check the others, then dropped:
// the stored ones stay.
function parseSettings(value: unknown, missing: readonly (keyof Settings)[]): Partial<Settings> {
  if (!isRecord(value)) throw new Error('objet attendu')
  const checked = checkSettings({ ...value, ...pick(DEFAULT_SETTINGS, missing) })
  const settings = Object.fromEntries(
    Object.entries(checked).filter(([key]) => !missing.some((missingKey) => missingKey === key)),
  )
  rejectUnexpectedKey(value, Object.keys(settings))
  return settings
}

function pick(settings: Settings, keys: readonly (keyof Settings)[]): Partial<Settings> {
  return Object.fromEntries(keys.map((key) => [key, settings[key]]))
}

function parseCard(entry: Record<string, unknown>): Card {
  return {
    ...parseCardWithoutLastRating(entry),
    lastRating: field(entry, 'lastRating', (value) => oneOf(value, RATINGS)),
  }
}

function parseCardWithoutLastRating(entry: Record<string, unknown>): CardWithoutLastRating {
  return {
    cardKey: field(entry, 'cardKey', cardKey),
    state: field(entry, 'state', (value) => oneOf(value, CARD_STATES)),
    due: field(entry, 'due', isoDate),
    stability: field(entry, 'stability', nonNegativeNumber),
    difficulty: field(entry, 'difficulty', nonNegativeNumber),
    scheduledDays: field(entry, 'scheduledDays', nonNegativeInteger),
    learningSteps: field(entry, 'learningSteps', nonNegativeInteger),
    reps: field(entry, 'reps', nonNegativeInteger),
    lapses: field(entry, 'lapses', nonNegativeInteger),
    lastReview: field(entry, 'lastReview', isoDate),
  }
}

function parseReview(entry: Record<string, unknown>): Review {
  const review: Review = {
    cardKey: field(entry, 'cardKey', cardKey),
    sessionId: field(entry, 'sessionId', text),
    answeredAt: field(entry, 'answeredAt', isoDate),
    path: field(entry, 'path', (value) => oneOf(value, ANSWER_PATHS)),
    rating: field(entry, 'rating', (value) => oneOf(value, RATINGS)),
  }
  return 'typedAnswer' in entry
    ? { ...review, typedAnswer: field(entry, 'typedAnswer', text) }
    : review
}

function parseNote(entry: Record<string, unknown>): CardNote {
  return { cardKey: field(entry, 'cardKey', cardKey), text: field(entry, 'text', noteText) }
}

// Refused rather than truncated: the app never writes a longer personal note, and cutting one
// would lose text without a word (D146). A history note is kept verbatim (D54).
function noteText(value: unknown): string {
  const note = text(value)
  if (!isHistoryNote(note) && note.length > NOTE_MAX_LENGTH) {
    throw new Error(`${NOTE_MAX_LENGTH} caractères au plus, ${note.length} trouvés`)
  }
  return note
}

function parseListed(entry: Record<string, unknown>): StudyListEntry {
  return { cardKey: field(entry, 'cardKey', cardKey), addedAt: field(entry, 'addedAt', isoDate) }
}

// An end without a score, or the reverse, is refused: a session is either finished or interrupted.
function parseSession(entry: Record<string, unknown>): SessionRecord {
  const session: SessionRecord = {
    id: field(entry, 'id', text),
    type: field(entry, 'type', (value) => oneOf(value, SESSION_TYPES)),
    startedAt: field(entry, 'startedAt', isoDate),
  }
  if (!('endedAt' in entry) && !('score' in entry)) return session
  return {
    ...session,
    endedAt: field(entry, 'endedAt', isoDate),
    score: field(entry, 'score', score),
  }
}

/** Parses each entry of the table; the parsed entry holds every key the file may contain. */
function entries<T extends object>(
  data: Record<string, unknown>,
  key: string,
  entryName: string,
  parse: (entry: Record<string, unknown>) => T,
): T[] {
  const table = data[key]
  if (!Array.isArray(table)) throw new Error(`« ${key} » : tableau attendu`)
  return table.map((entry: unknown, index) =>
    withEntryName(`${entryName} n° ${index + 1}`, () => {
      if (!isRecord(entry)) throw new Error('objet attendu')
      const parsed = parse(entry)
      rejectUnexpectedKey(entry, Object.keys(parsed))
      return parsed
    }),
  )
}

function field<T>(entry: Record<string, unknown>, key: string, check: (value: unknown) => T): T {
  return withEntryName(`« ${key} »`, () => check(entry[key]))
}

function rejectUnexpectedKey(entry: Record<string, unknown>, expected: readonly string[]): void {
  const unexpected = Object.keys(entry).find((key) => !expected.includes(key))
  if (unexpected !== undefined) throw new Error(`clé inattendue « ${unexpected} »`)
}

// The database would refuse the second one, with a storage error instead of a file error.
function rejectDuplicate(entryName: string, keys: readonly string[]): void {
  const seen = new Set<string>()
  for (const key of keys) {
    if (seen.has(key)) throw new Error(`${entryName} « ${key} » en double`)
    seen.add(key)
  }
}

function cardKey(value: unknown): string {
  if (typeof value !== 'string' || !isCardKey(value)) {
    throw new Error(`clé de carte invalide « ${String(value)} »`)
  }
  return value
}

// Only the exact form JSON.stringify writes: Date parsing accepts many others, some in local time,
// and rolls 30 February over to March. A stored string would make isDue silently false.
function isoDate(value: unknown): Date {
  const date = typeof value === 'string' ? new Date(value) : undefined
  if (date === undefined || Number.isNaN(date.getTime()) || date.toISOString() !== value) {
    throw new Error(`date ISO attendue, trouvée « ${String(value)} »`)
  }
  return date
}

function text(value: unknown): string {
  if (typeof value !== 'string' || value.trim() === '') throw new Error('texte attendu')
  return value
}

function nonNegativeNumber(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
    throw new Error(`nombre positif ou nul attendu, trouvé « ${String(value)} »`)
  }
  return value
}

function score(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0 || value > 20) {
    throw new Error(`note sur 20 attendue, trouvée « ${String(value)} »`)
  }
  return value
}

function nonNegativeInteger(value: unknown): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 0) {
    throw new Error(`entier positif ou nul attendu, trouvé « ${String(value)} »`)
  }
  return value
}

function oneOf<T extends string>(value: unknown, values: readonly T[]): T {
  const found = values.find((candidate) => candidate === value)
  if (found === undefined) {
    const expected =
      values.length === 1
        ? values.join('')
        : `${values.slice(0, -1).join(', ')} ou ${values.at(-1) ?? ''}`
    throw new Error(`${expected} attendu, trouvé « ${String(value)} »`)
  }
  return found
}
