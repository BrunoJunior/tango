// Must stay first: it installs the global indexedDB that Dexie needs when database.ts is imported.
import 'fake-indexeddb/auto'
import { Dexie } from 'dexie'
import { beforeEach, describe, expect, it } from 'vitest'
import { reviewCard, type Card } from '../../domain/card/card.ts'
import type { Rating, Review } from '../../domain/card/review.ts'
import { DEFAULT_SETTINGS } from '../../domain/settings/settings.ts'
import { studyDay } from '../../domain/card/study-day.ts'
import {
  addSession,
  countNormalAnswersOn,
  db,
  finishSession,
  addToStudyList,
  hasUserData,
  loadSessionReviews,
  loadCardReviews,
  loadCards,
  loadFinishedSessions,
  loadLatestSession,
  loadNotes,
  loadSettings,
  loadStudyListEntries,
  loadStudyListKeys,
  loadUserData,
  loadWeightedScores,
  removeFromStudyList,
  replaceUserData,
  savePersonalNote,
  saveReview,
  saveSettings,
} from '../database.ts'

function review(cardKey: string, answeredAt: Date): Review {
  return { cardKey, sessionId: 'session-1', answeredAt, path: 'L+', rating: 'Good' }
}

async function storedCard(cardKey: string): Promise<Card> {
  const card = await db.cards.get(cardKey)
  if (!card) throw new Error(`no card stored for ${cardKey}`)
  return card
}

describe('database', () => {
  beforeEach(async () => {
    await Promise.all(db.tables.map((table) => table.clear()))
  })

  it('files a review by study day around the 4 a.m. rollover', async () => {
    await saveReview(review('kanji:一:meaning', new Date(2026, 10, 29, 3, 59)))
    await saveReview(review('kanji:二:meaning', new Date(2026, 10, 29, 4, 0)))

    expect(await db.reviews.orderBy('id').toArray()).toEqual([
      expect.objectContaining({ cardKey: 'kanji:一:meaning', studyDay: '2026-11-28' }),
      expect.objectContaining({ cardKey: 'kanji:二:meaning', studyDay: '2026-11-29' }),
    ])
  })

  it('loads every stored card', async () => {
    await saveReview(review('kanji:一:meaning', new Date(2026, 10, 29, 14, 30)))
    await saveReview(review('word:1:jp_fr', new Date(2026, 10, 29, 14, 31)))

    expect((await loadCards()).map((card) => card.cardKey).sort()).toEqual([
      'kanji:一:meaning',
      'word:1:jp_fr',
    ])
  })

  it('stores every review field, the typed answer being optional', async () => {
    const withAnswer: Review = {
      ...review('kanji:一:meaning', new Date(2026, 10, 29, 14, 30)),
      typedAnswer: 'one',
    }
    const withoutAnswer: Review = {
      ...review('kanji:二:meaning', new Date(2026, 10, 29, 14, 31)),
      path: '?',
      rating: 'Again',
    }
    await saveReview(withAnswer)
    await saveReview(withoutAnswer)

    const stored = await db.reviews.orderBy('id').toArray()
    expect(stored).toEqual([
      expect.objectContaining(withAnswer),
      expect.objectContaining(withoutAnswer),
    ])
    expect(stored[1]).not.toHaveProperty('typedAnswer')
  })

  it('creates the card on its first answer, then reschedules it', async () => {
    const firstAnswer = new Date(2026, 10, 29, 14, 30)
    await saveReview(review('kanji:一:meaning', firstAnswer))
    const created = await storedCard('kanji:一:meaning')

    expect(created).toEqual(
      expect.objectContaining({ cardKey: 'kanji:一:meaning', reps: 1, lastReview: firstAnswer }),
    )
    expect(created.due > firstAnswer).toBe(true)

    await saveReview(review('kanji:一:meaning', created.due))

    expect(await storedCard('kanji:一:meaning')).toEqual(
      expect.objectContaining({ reps: 2, lastReview: created.due }),
    )
    expect(await db.cards.count()).toBe(1)
  })

  it('saves an answer dated before the last review, with its real date and study day', async () => {
    // Clock moved back after a restore from a device whose clock was ahead (D57).
    const lastReview = new Date(2026, 10, 29, 14, 30)
    await saveReview(review('kanji:一:meaning', lastReview))
    const earlier = review('kanji:一:meaning', new Date(2026, 10, 28, 9, 0))

    await saveReview(earlier)

    expect(await storedCard('kanji:一:meaning')).toEqual(
      expect.objectContaining({ reps: 2, lastReview }),
    )
    expect((await db.reviews.orderBy('id').toArray())[1]).toEqual(
      expect.objectContaining({ ...earlier, studyDay: '2026-11-28' }),
    )
  })

  it('stores a started session without end or score, then finishes it with its score', async () => {
    const startedAt = new Date(2026, 10, 29, 14, 0)
    await addSession({ id: 'session-1', type: 'normal', startedAt })
    await saveReview(review('kanji:一:meaning', new Date(2026, 10, 29, 14, 1)))
    await saveReview({ ...review('kanji:二:meaning', new Date(2026, 10, 29, 14, 2)), path: 'Q+' })
    await saveReview({ ...review('kanji:三:meaning', new Date(2026, 10, 29, 14, 3)), path: '?' })
    // Another session's answer does not count.
    await saveReview({
      ...review('kanji:四:meaning', new Date(2026, 10, 29, 14, 3)),
      sessionId: 'x',
    })

    expect(await db.sessions.get('session-1')).toEqual({
      id: 'session-1',
      type: 'normal',
      startedAt,
    })

    const endedAt = new Date(2026, 10, 29, 14, 3)
    expect(await finishSession('session-1', endedAt)).toBe(10)
    expect(await db.sessions.get('session-1')).toEqual({
      id: 'session-1',
      type: 'normal',
      startedAt,
      endedAt,
      score: 10,
    })
  })

  it('drops the questions of a session when it finishes', async () => {
    const startedAt = new Date(2026, 10, 29, 14, 0)
    const multipleChoice = { choices: ['un', 'deux', 'trois', 'quatre'], answer: 'un' }
    const questions = [{ cardKey: 'kanji:一:meaning', multipleChoice }]
    await addSession({ id: 'session-1', type: 'normal', startedAt, questions })
    expect(await db.sessions.get('session-1')).toEqual(expect.objectContaining({ questions }))
    await saveReview(review('kanji:一:meaning', new Date(2026, 10, 29, 14, 1)))

    const endedAt = new Date(2026, 10, 29, 14, 1)
    await finishSession('session-1', endedAt)

    expect(await db.sessions.get('session-1')).toEqual({
      id: 'session-1',
      type: 'normal',
      startedAt,
      endedAt,
      score: 20,
    })
  })

  it('loads the session started last and the cards answered in it', async () => {
    expect(await loadLatestSession()).toBeUndefined()
    // Added first and with the smaller id: only its start makes it the latest.
    const latest = { id: 'a', type: 'normal', startedAt: new Date(2026, 10, 29, 20, 0) } as const
    await addSession(latest)
    await addSession({ id: 'b', type: 'normal', startedAt: new Date(2026, 10, 29, 14, 0) })
    await saveReview({
      ...review('kanji:一:meaning', new Date(2026, 10, 29, 20, 1)),
      sessionId: 'a',
    })
    await saveReview({
      ...review('kanji:二:meaning', new Date(2026, 10, 29, 14, 1)),
      sessionId: 'b',
    })
    await saveReview({
      ...review('kanji:三:meaning', new Date(2026, 10, 29, 20, 2)),
      sessionId: 'a',
    })

    expect(await loadLatestSession()).toEqual(latest)
    expect((await loadSessionReviews('a')).map((stored) => stored.cardKey)).toEqual([
      'kanji:一:meaning',
      'kanji:三:meaning',
    ])
  })

  it('loads the last finished sessions, latest first, interrupted ones left out', async () => {
    expect(await loadFinishedSessions(2)).toEqual([])
    const finished = (id: string, hour: number, score: number) =>
      ({
        id,
        type: 'normal',
        startedAt: new Date(2026, 10, 29, hour, 0),
        endedAt: new Date(2026, 10, 29, hour, 5),
        score,
      }) as const
    // Added out of order: only their start orders them.
    await addSession(finished('a', 9, 10))
    await addSession(finished('c', 11, 12))
    await addSession({ id: 'd', type: 'normal', startedAt: new Date(2026, 10, 29, 12, 0) })
    await addSession(finished('b', 10, 20))

    expect(await loadFinishedSessions(2)).toEqual([finished('c', 11, 12), finished('b', 10, 20)])
  })

  it('loads each finished session with its number of answers, interrupted ones left out', async () => {
    const startedAt = new Date(2026, 10, 29, 14, 0)
    const endedAt = new Date(2026, 10, 29, 14, 2)
    await addSession({ id: 'session-1', type: 'normal', startedAt })
    await addSession({ id: 'session-2', type: 'normal', startedAt: new Date(2026, 10, 29, 15, 0) })
    await saveReview(review('kanji:一:meaning', new Date(2026, 10, 29, 14, 1)))
    await saveReview(review('kanji:二:meaning', endedAt))
    await finishSession('session-1', endedAt)
    // An answer of the interrupted session.
    await saveReview({ ...review('kanji:三:meaning', endedAt), sessionId: 'session-2' })
    // A review restored from a version 1 or 2 backup, without its session.
    await saveReview({ ...review('kanji:四:meaning', endedAt), sessionId: 'restored-v2' })

    expect(await loadWeightedScores()).toEqual([{ endedAt, score: 20, answers: 2 }])
  })

  it('counts the answers of a study day given in normal sessions only', async () => {
    await addSession({ id: 'normal', type: 'normal', startedAt: new Date(2026, 10, 28, 23, 0) })
    await addSession({ id: 'failed', type: 'mostFailed', startedAt: new Date(2026, 10, 29, 9, 0) })
    // Before the 4 a.m. rollover: still study day 2026-11-28.
    await saveReview({
      ...review('kanji:一:meaning', new Date(2026, 10, 29, 3, 0)),
      sessionId: 'normal',
    })
    await saveReview({
      ...review('kanji:二:meaning', new Date(2026, 10, 29, 4, 0)),
      sessionId: 'normal',
    })
    await saveReview({
      ...review('kanji:三:meaning', new Date(2026, 10, 29, 4, 1)),
      sessionId: 'normal',
    })
    await saveReview({
      ...review('kanji:四:meaning', new Date(2026, 10, 29, 9, 1)),
      sessionId: 'failed',
    })
    // A review restored from a version 1 or 2 backup, without its session.
    await saveReview({
      ...review('kanji:五:meaning', new Date(2026, 10, 29, 9, 2)),
      sessionId: 'restored-v2',
    })

    expect(await countNormalAnswersOn('2026-11-29')).toBe(2)
    expect(await countNormalAnswersOn('2026-11-28')).toBe(1)
    expect(await countNormalAnswersOn('2026-11-30')).toBe(0)
  })

  it('refuses to finish a session that was never stored', async () => {
    await saveReview(review('kanji:一:meaning', new Date(2026, 10, 29, 14, 1)))

    await expect(finishSession('session-1', new Date(2026, 10, 29, 14, 1))).rejects.toThrow(
      'No session session-1 to finish',
    )
  })

  it('loads the default settings until some are saved, then the saved ones', async () => {
    expect(await loadSettings()).toEqual(DEFAULT_SETTINGS)

    const settings = { ...DEFAULT_SETTINGS, dailyNewWords: 0, maxSessionQuestions: 30 }
    await saveSettings(settings)

    expect(await loadSettings()).toEqual(settings)
  })

  it('gives a setting missing from the saved ones its default (#57)', async () => {
    const { dailyNewFrJp, ...savedBeforeFrJp } = { ...DEFAULT_SETTINGS, dailyNewKanji: 5 }
    await db.settings.put(savedBeforeFrJp as typeof DEFAULT_SETTINGS, 'settings')

    expect(await loadSettings()).toEqual({ ...savedBeforeFrJp, dailyNewFrJp })
  })

  it('starts the reading quota saved before it at the saved words quota (#92)', async () => {
    const { dailyNewReading, ...savedBefore } = { ...DEFAULT_SETTINGS, dailyNewWords: 4 }
    await db.settings.put(savedBefore as typeof DEFAULT_SETTINGS, 'settings')

    // The default is 10: the stored words quota, 4, wins.
    expect(dailyNewReading).toBe(10)
    expect(await loadSettings()).toEqual({ ...savedBefore, dailyNewReading: 4 })
  })

  it('schedules an answer with the saved target retention', async () => {
    const answeredAt = new Date(2026, 10, 29, 14, 30)
    await saveSettings({ ...DEFAULT_SETTINGS, targetRetention: 80 })
    await saveReview(review('kanji:一:meaning', answeredAt))
    const first = await storedCard('kanji:一:meaning')

    await saveReview(review('kanji:一:meaning', first.due))

    const expected = reviewCard(first, review('kanji:一:meaning', first.due), 80)
    expect(await storedCard('kanji:一:meaning')).toEqual(expected)
    expect(expected).not.toEqual(reviewCard(first, review('kanji:一:meaning', first.due), 90))
  })

  it('leaves the card untouched when the review cannot be saved', async () => {
    // A function cannot be stored in IndexedDB: adding the review fails after the card was put.
    const unstorable = { ...review('kanji:一:meaning', new Date(2026, 10, 29, 14, 30)) }
    Object.assign(unstorable, { typedAnswer: () => 'one' })

    await expect(saveReview(unstorable)).rejects.toThrow()

    expect(await db.cards.count()).toBe(0)
    expect(await db.reviews.count()).toBe(0)
  })
})

describe('user data replacement', () => {
  const answeredAt = new Date(2026, 10, 28, 19, 0)
  const importedCard = reviewCard(
    undefined,
    {
      cardKey: 'kanji:持:meaning',
      answeredAt,
      rating: 'Again',
    },
    90,
  )

  beforeEach(async () => {
    await Promise.all(db.tables.map((table) => table.clear()))
  })

  it('tells whether any user data is stored', async () => {
    expect(await hasUserData()).toBe(false)

    await db.notes.add({ cardKey: 'kanji:持:meaning', text: 'confondu avec 寺' })

    expect(await hasUserData()).toBe(true)
  })

  it('counts a study list entry alone as user data (D131)', async () => {
    await addToStudyList('kanji:持:meaning', answeredAt)

    expect(await hasUserData()).toBe(true)
  })

  it('counts a session started without any answer as user data', async () => {
    await addSession({ id: 'session-1', type: 'normal', startedAt: answeredAt })

    expect(await hasUserData()).toBe(true)
  })

  it('replaces every card, review, note, session and study list entry', async () => {
    await addToStudyList('kanji:一:meaning', answeredAt)
    await saveReview(review('kanji:一:meaning', new Date(2026, 10, 29, 14, 30)))
    await db.notes.add({ cardKey: 'kanji:一:meaning', text: 'old note' })
    await addSession({ id: 'old', type: 'normal', startedAt: answeredAt })
    const importedSession = { id: 'session-1', type: 'normal', startedAt: answeredAt } as const

    const importedReview = review('kanji:持:meaning', new Date(2026, 10, 29, 3, 30))

    await replaceUserData({
      cards: [importedCard],
      reviews: [importedReview],
      notes: [{ cardKey: 'kanji:持:meaning', text: 'confondu avec 寺' }],
      sessions: [importedSession],
      studyList: [{ cardKey: 'kanji:持:meaning', addedAt: answeredAt }],
    })

    expect(await loadCards()).toEqual([importedCard])
    expect(await db.sessions.toArray()).toEqual([importedSession])
    expect(await loadStudyListEntries()).toEqual([
      { cardKey: 'kanji:持:meaning', addedAt: answeredAt },
    ])
    // The study day is derived as when the review was first saved (D39).
    expect(await db.reviews.toArray()).toEqual([
      expect.objectContaining({ ...importedReview, studyDay: '2026-11-28' }),
    ])
    expect(await db.notes.toArray()).toEqual([
      expect.objectContaining({ cardKey: 'kanji:持:meaning', text: 'confondu avec 寺' }),
    ])
  })

  it('replaces the settings when given, and keeps them otherwise', async () => {
    const saved = { ...DEFAULT_SETTINGS, dailyNewKanji: 5 }
    const restored = { ...DEFAULT_SETTINGS, targetRetention: 85 }
    const noData = { cards: [], reviews: [], notes: [], sessions: [], studyList: [] }
    await saveSettings(saved)

    // A backup from before the settings has none: they stay (D91).
    await replaceUserData(noData)
    expect(await loadSettings()).toEqual(saved)

    await replaceUserData({ ...noData, settings: restored })
    expect(await loadSettings()).toEqual(restored)
  })

  it('keeps the saved settings a backup file does not hold (#57)', async () => {
    const noData = { cards: [], reviews: [], notes: [], sessions: [], studyList: [] }
    await saveSettings({ ...DEFAULT_SETTINGS, dailyNewFrJp: 4 })

    // A version 4 file predates the fr_jp quota.
    await replaceUserData({ ...noData, settings: { dailyNewKanji: 5 } })

    expect(await loadSettings()).toEqual({ ...DEFAULT_SETTINGS, dailyNewKanji: 5, dailyNewFrJp: 4 })
  })

  it('starts the reading quota a backup file does not hold at its words quota (#92)', async () => {
    const noData = { cards: [], reviews: [], notes: [], sessions: [], studyList: [] }
    const { dailyNewReading, ...versionSix } = { ...DEFAULT_SETTINGS, dailyNewWords: 4 }

    // A version 6 file predates the reading quota; nothing saved yet.
    await replaceUserData({ ...noData, settings: versionSix })

    expect(dailyNewReading).toBe(10)
    expect(await loadSettings()).toEqual({ ...versionSix, dailyNewReading: 4 })
  })

  it('takes the words quota of the backup for a reading quota never saved (#92)', async () => {
    const noData = { cards: [], reviews: [], notes: [], sessions: [], studyList: [] }
    const { dailyNewReading, ...savedBefore } = { ...DEFAULT_SETTINGS, dailyNewWords: 4 }
    await db.settings.put(savedBefore as typeof DEFAULT_SETTINGS, 'settings')
    const versionSix = { ...savedBefore, dailyNewWords: 15 }

    await replaceUserData({ ...noData, settings: versionSix })
    expect(dailyNewReading).toBe(10)
    expect(await loadSettings()).toEqual({ ...versionSix, dailyNewReading: 15 })

    // A reading quota saved since stays.
    await saveSettings({ ...versionSix, dailyNewReading: 7 })
    await replaceUserData({ ...noData, settings: { ...versionSix, dailyNewWords: 3 } })
    expect(await loadSettings()).toEqual({ ...versionSix, dailyNewWords: 3, dailyNewReading: 7 })
  })

  it('does not count saved settings alone as user data', async () => {
    await saveSettings(DEFAULT_SETTINGS)

    expect(await hasUserData()).toBe(false)
  })

  it('loads every user table in insertion order, without the stored ids and study days', async () => {
    const answers = [
      { ...review('kanji:一:meaning', new Date(2026, 10, 29, 14, 30)), typedAnswer: 'one' },
      { ...review('kanji:二:meaning', new Date(2026, 10, 29, 14, 31)), path: '?', rating: 'Again' },
      review('kanji:一:meaning', new Date(2026, 10, 29, 14, 32)),
    ] satisfies Review[]
    for (const answer of answers) await saveReview(answer)
    await db.notes.bulkAdd([
      { cardKey: 'kanji:二:meaning', text: 'first' },
      { cardKey: 'kanji:一:meaning', text: 'second' },
    ])
    const later = { id: 'a', type: 'normal', startedAt: new Date(2026, 10, 29, 20, 0) } as const
    const earlier = {
      id: 'b',
      type: 'normal',
      startedAt: new Date(2026, 10, 29, 14, 0),
      endedAt: new Date(2026, 10, 29, 14, 32),
      score: 12.5,
    } as const
    await addSession(later)
    await addSession(earlier)
    await addToStudyList('kanji:二:meaning', new Date(2026, 10, 29, 15, 0))

    const userData = await loadUserData()

    expect(userData).toEqual({
      cards: await loadCards(),
      reviews: answers,
      notes: [
        { cardKey: 'kanji:二:meaning', text: 'first' },
        { cardKey: 'kanji:一:meaning', text: 'second' },
      ],
      sessions: [earlier, later],
      studyList: [{ cardKey: 'kanji:二:meaning', addedAt: new Date(2026, 10, 29, 15, 0) }],
      settings: DEFAULT_SETTINGS,
    })
    expect(userData.reviews[1]).not.toHaveProperty('typedAnswer')
  })

  it('restores loaded user data as it was, every date a Date', async () => {
    await saveReview(review('kanji:一:meaning', new Date(2026, 10, 29, 14, 30)))
    await db.notes.add({ cardKey: 'kanji:一:meaning', text: 'note' })
    await addSession({ id: 'session-1', type: 'normal', startedAt: answeredAt })
    await finishSession('session-1', new Date(2026, 10, 29, 14, 30))
    await addToStudyList('kanji:一:meaning', answeredAt)
    const saved = await loadUserData()
    const savedReviews = await db.reviews.toArray()

    await replaceUserData({ cards: [], reviews: [], notes: [], sessions: [], studyList: [] })
    await replaceUserData(saved)

    expect(await loadUserData()).toEqual(saved)
    expect((await db.reviews.toArray()).map((stored) => stored.studyDay)).toEqual(
      savedReviews.map((stored) => stored.studyDay),
    )
    const [card] = await loadCards()
    expect(card?.due).toBeInstanceOf(Date)
    expect(card?.lastReview).toBeInstanceOf(Date)
    expect((await db.reviews.toArray())[0]?.answeredAt).toBeInstanceOf(Date)
    expect((await db.sessions.toArray())[0]?.endedAt).toBeInstanceOf(Date)
    expect((await loadStudyListEntries())[0]?.addedAt).toBeInstanceOf(Date)
  })

  it('empties the study list when the backup holds none (D131)', async () => {
    await addToStudyList('kanji:一:meaning', answeredAt)

    await replaceUserData({ cards: [], reviews: [], notes: [], sessions: [], studyList: [] })

    expect(await loadStudyListEntries()).toEqual([])
  })

  it('keeps the previous data when the replacement fails', async () => {
    await saveReview(review('kanji:一:meaning', new Date(2026, 10, 29, 14, 30)))
    // A function cannot be stored in IndexedDB: adding the note fails after the cards were added.
    const unstorable = { cardKey: 'kanji:持:meaning', text: 'note' }
    Object.assign(unstorable, { text: () => 'note' })

    await expect(
      replaceUserData({
        cards: [importedCard],
        reviews: [],
        notes: [unstorable],
        sessions: [],
        studyList: [],
      }),
    ).rejects.toThrow()

    expect((await loadCards()).map((card) => card.cardKey)).toEqual(['kanji:一:meaning'])
    expect(await db.reviews.count()).toBe(1)
    expect(await db.notes.count()).toBe(0)
  })

  it('loads the notes of the given cards in insertion order', async () => {
    await replaceUserData({
      cards: [],
      reviews: [],
      sessions: [],
      studyList: [],
      notes: [
        { cardKey: 'kanji:持:meaning', text: 'first' },
        { cardKey: 'kanji:言:meaning', text: 'other card' },
        { cardKey: 'kanji:持:meaning', text: 'second' },
        { cardKey: 'kanji:人:meaning', text: 'third card' },
      ],
    })

    expect(await loadNotes(['kanji:持:meaning', 'kanji:人:meaning'])).toEqual([
      expect.objectContaining({ cardKey: 'kanji:持:meaning', text: 'first' }),
      expect.objectContaining({ cardKey: 'kanji:持:meaning', text: 'second' }),
      expect.objectContaining({ cardKey: 'kanji:人:meaning', text: 'third card' }),
    ])
  })

  it('loads the reviews of the given cards only', async () => {
    await saveReview(review('kanji:一:meaning', new Date(2026, 10, 29, 14, 0)))
    await saveReview(review('kanji:二:meaning', new Date(2026, 10, 29, 14, 1)))
    await saveReview(review('word:1:jp_fr', new Date(2026, 10, 29, 14, 2)))

    const reviews = await loadCardReviews(['kanji:一:meaning', 'word:1:jp_fr'])

    expect(reviews.map(({ cardKey }) => cardKey).sort()).toEqual([
      'kanji:一:meaning',
      'word:1:jp_fr',
    ])
  })

  it('replaces the personal notes of a card, its history and other cards untouched', async () => {
    const history = { cardKey: 'kanji:持:meaning', text: 'Historique : 5:L- sens' }
    const otherCard = { cardKey: 'kanji:言:meaning', text: 'other card' }
    await replaceUserData({
      cards: [],
      reviews: [],
      sessions: [],
      studyList: [],
      notes: [
        { cardKey: 'kanji:持:meaning', text: 'first' },
        history,
        otherCard,
        { cardKey: 'kanji:持:meaning', text: 'second' },
      ],
    })

    await savePersonalNote('kanji:持:meaning', 'confondu avec 寺')

    expect(await loadNotes(['kanji:持:meaning', 'kanji:言:meaning'])).toEqual([
      expect.objectContaining(history),
      expect.objectContaining(otherCard),
      expect.objectContaining({ cardKey: 'kanji:持:meaning', text: 'confondu avec 寺' }),
    ])
  })

  it('deletes the personal note of a card on an empty text, and adds one where none was', async () => {
    await savePersonalNote('kanji:持:meaning', 'confondu avec 寺')
    expect(await db.notes.count()).toBe(1)

    await savePersonalNote('kanji:持:meaning', '')

    expect(await db.notes.count()).toBe(0)
  })
})

describe('study list', () => {
  const first = new Date(2026, 10, 29, 14, 0)

  beforeEach(async () => {
    await Promise.all(db.tables.map((table) => table.clear()))
  })

  it('adds a card once, keeping the date it was first added', async () => {
    await addToStudyList('kanji:一:meaning', first)
    await addToStudyList('kanji:一:meaning', new Date(2026, 10, 30, 9, 0))

    expect(await loadStudyListEntries()).toEqual([{ cardKey: 'kanji:一:meaning', addedAt: first }])
  })

  it('removes a card, and ignores one that is not in the list', async () => {
    await addToStudyList('kanji:一:meaning', first)
    await addToStudyList('word:1:jp_fr', first)

    await removeFromStudyList('kanji:一:meaning')
    await removeFromStudyList('kanji:二:meaning')

    expect((await loadStudyListEntries()).map(({ cardKey }) => cardKey)).toEqual(['word:1:jp_fr'])
  })

  it('tells which of the given cards are in the list', async () => {
    await addToStudyList('kanji:一:meaning', first)
    await addToStudyList('word:1:jp_fr', first)

    expect(await loadStudyListKeys(['kanji:一:meaning', 'kanji:二:meaning'])).toEqual(
      new Set(['kanji:一:meaning']),
    )
  })
})

describe('database upgrade to version 9', () => {
  it('keeps every review and reads them by card', async () => {
    db.close()
    await Dexie.delete('tango')
    const version8 = new Dexie('tango')
    version8.version(1).stores({ reviews: '++id, studyDay' })
    version8.version(2).stores({ cards: 'cardKey, due' })
    version8.version(3).stores({ notes: '++id, cardKey' })
    version8.version(4).stores({})
    version8.version(5).stores({ sessions: 'id', reviews: '++id, studyDay, sessionId' })
    version8.version(6).stores({ sessions: 'id, startedAt' })
    version8.version(7).stores({ settings: '' })
    version8.version(8).stores({ studyList: 'cardKey' })
    const answeredAt = new Date(2026, 10, 29, 14, 1)
    const stored = [
      { ...review('kanji:一:meaning', answeredAt), studyDay: '2026-11-29' },
      { ...review('kanji:二:meaning', answeredAt), studyDay: '2026-11-29' },
    ]
    await version8.table('reviews').bulkAdd(stored)
    version8.close()

    await db.open()

    expect(await db.reviews.count()).toBe(2)
    expect(await loadCardReviews(['kanji:一:meaning'])).toEqual([
      expect.objectContaining(review('kanji:一:meaning', answeredAt)),
    ])
  })
})

describe('database upgrade to version 8', () => {
  it('keeps every card, review, note, session and setting, and starts with an empty list', async () => {
    db.close()
    await Dexie.delete('tango')
    const version7 = new Dexie('tango')
    version7.version(1).stores({ reviews: '++id, studyDay' })
    version7.version(2).stores({ cards: 'cardKey, due' })
    version7.version(3).stores({ notes: '++id, cardKey' })
    version7.version(4).stores({})
    version7.version(5).stores({ sessions: 'id', reviews: '++id, studyDay, sessionId' })
    version7.version(6).stores({ sessions: 'id, startedAt' })
    version7.version(7).stores({ settings: '' })
    const card = reviewCard(
      undefined,
      { cardKey: 'kanji:一:meaning', answeredAt: new Date(2026, 10, 29, 14, 1), rating: 'Good' },
      90,
    )
    const settings = { ...DEFAULT_SETTINGS, dailyNewKanji: 5 }
    await version7.table('cards').add(card)
    await version7.table('notes').add({ cardKey: 'kanji:一:meaning', text: 'confondu avec 二' })
    await version7.table('settings').put(settings, 'settings')
    version7.close()

    await db.open()

    expect(await loadCards()).toEqual([card])
    expect(await db.notes.count()).toBe(1)
    expect(await loadSettings()).toEqual(settings)
    expect(await loadStudyListEntries()).toEqual([])
  })
})

describe('database upgrade to version 7', () => {
  it('keeps every card, review, note and session, and reads the default settings', async () => {
    db.close()
    await Dexie.delete('tango')
    const sprint4 = new Dexie('tango')
    sprint4.version(1).stores({ reviews: '++id, studyDay' })
    sprint4.version(2).stores({ cards: 'cardKey, due' })
    sprint4.version(3).stores({ notes: '++id, cardKey' })
    sprint4.version(4).stores({})
    sprint4.version(5).stores({ sessions: 'id', reviews: '++id, studyDay, sessionId' })
    sprint4.version(6).stores({ sessions: 'id, startedAt' })
    const card = reviewCard(
      undefined,
      { cardKey: 'kanji:一:meaning', answeredAt: new Date(2026, 10, 29, 14, 1), rating: 'Good' },
      90,
    )
    const stored = review('kanji:一:meaning', card.lastReview)
    const questions = [
      {
        cardKey: 'kanji:一:meaning',
        multipleChoice: { choices: ['a', 'b', 'c', 'd'], answer: 'a' },
      },
    ]
    await sprint4.table('cards').add(card)
    await sprint4.table('reviews').add({ ...stored, studyDay: studyDay(stored.answeredAt) })
    await sprint4.table('notes').add({ cardKey: 'kanji:一:meaning', text: 'confondu avec 二' })
    await sprint4
      .table('sessions')
      .add({ id: 'session-1', type: 'normal', startedAt: card.lastReview, questions })
    const before = await Promise.all(
      ['cards', 'reviews', 'notes', 'sessions'].map((name) => sprint4.table(name).toArray()),
    )
    sprint4.close()

    await db.open()

    expect(
      await Promise.all(
        [db.cards, db.reviews, db.notes, db.sessions].map((table) => table.toArray()),
      ),
    ).toEqual(before)
    expect(await loadSettings()).toEqual(DEFAULT_SETTINGS)
  })
})

describe('database upgrade to version 6', () => {
  it('keeps every card, review, note and session, and finds the latest session', async () => {
    db.close()
    await Dexie.delete('tango')
    const sprint3 = new Dexie('tango')
    sprint3.version(1).stores({ reviews: '++id, studyDay' })
    sprint3.version(2).stores({ cards: 'cardKey, due' })
    sprint3.version(3).stores({ notes: '++id, cardKey' })
    sprint3.version(4).stores({})
    sprint3.version(5).stores({ sessions: 'id', reviews: '++id, studyDay, sessionId' })
    const card = reviewCard(
      undefined,
      {
        cardKey: 'kanji:一:meaning',
        answeredAt: new Date(2026, 10, 29, 14, 1),
        rating: 'Good',
      },
      90,
    )
    const stored = review('kanji:一:meaning', card.lastReview)
    const finished = {
      id: 'session-1',
      type: 'normal',
      startedAt: new Date(2026, 10, 29, 14, 0),
      endedAt: card.lastReview,
      score: 20,
    }
    // Interrupted before this version: stored without its questions, never resumable (D80).
    const interrupted = {
      id: 'session-2',
      type: 'normal',
      startedAt: new Date(2026, 10, 29, 20, 0),
    }
    await sprint3.table('cards').add(card)
    await sprint3.table('reviews').add({ ...stored, studyDay: studyDay(stored.answeredAt) })
    await sprint3.table('notes').add({ cardKey: 'kanji:一:meaning', text: 'confondu avec 二' })
    await sprint3.table('sessions').bulkAdd([interrupted, finished])
    const before = await Promise.all(
      ['cards', 'reviews', 'notes', 'sessions'].map((name) => sprint3.table(name).toArray()),
    )
    sprint3.close()

    await db.open()

    expect(
      await Promise.all(
        [db.cards, db.reviews, db.notes, db.sessions].map((table) => table.toArray()),
      ),
    ).toEqual(before)
    expect(await loadLatestSession()).toEqual(interrupted)
  })
})

describe('database upgrade to version 5', () => {
  it('keeps every card, review and note, and adds an empty sessions table', async () => {
    db.close()
    await Dexie.delete('tango')
    const sprint3 = new Dexie('tango')
    sprint3.version(1).stores({ reviews: '++id, studyDay' })
    sprint3.version(2).stores({ cards: 'cardKey, due' })
    sprint3.version(3).stores({ notes: '++id, cardKey' })
    sprint3.version(4).stores({})
    const card = reviewCard(
      undefined,
      {
        cardKey: 'kanji:一:meaning',
        answeredAt: new Date(2026, 10, 29, 14, 0),
        rating: 'Hard',
      },
      90,
    )
    const stored = { ...review('kanji:一:meaning', card.lastReview), path: 'Q+', rating: 'Hard' }
    await sprint3.table('cards').add(card)
    await sprint3.table('reviews').add({ ...stored, studyDay: studyDay(stored.answeredAt) })
    await sprint3.table('notes').add({ cardKey: 'kanji:一:meaning', text: 'confondu avec 二' })
    const before = await Promise.all(
      ['cards', 'reviews', 'notes'].map((name) => sprint3.table(name).toArray()),
    )
    sprint3.close()

    await db.open()

    expect(
      await Promise.all([db.cards, db.reviews, db.notes].map((table) => table.toArray())),
    ).toEqual(before)
    expect(await db.sessions.count()).toBe(0)
    // Reviews saved before the upgrade are found by session.
    expect(await db.reviews.where('sessionId').equals('session-1').count()).toBe(1)
  })
})

describe('database upgrade to version 4', () => {
  function storedBeforeVersion4(cardKey: string, ratings: readonly Rating[]) {
    const card = ratings.reduce<Card | undefined>(
      (previous, rating) =>
        reviewCard(
          previous,
          {
            cardKey,
            answeredAt: previous?.due ?? new Date(2026, 10, 25, 9, 0),
            rating,
          },
          90,
        ),
      undefined,
    ) as Card
    const withoutLastRating: Record<string, unknown> = { ...card }
    delete withoutLastRating.lastRating
    return { card, withoutLastRating }
  }

  it('gives each card the rating of its latest review, or one inferred from its interval', async () => {
    db.close()
    await Dexie.delete('tango')
    const sprint2 = new Dexie('tango')
    sprint2.version(1).stores({ reviews: '++id, studyDay' })
    sprint2.version(2).stores({ cards: 'cardKey, due' })
    sprint2.version(3).stores({ notes: '++id, cardKey' })
    // Answered in the app: the reviews tell the last rating, here Hard after Again.
    const answered = storedBeforeVersion4('kanji:一:meaning', ['Again', 'Hard'])
    // Imported from the old progress file, no reviews (D52): a one-day interval means Again (D58).
    const importedFailed = storedBeforeVersion4('kanji:持:meaning', ['Good', 'Again'])
    const importedKnown = storedBeforeVersion4('word:25:jp_fr', ['Good', 'Good'])
    await sprint2
      .table('cards')
      .bulkAdd([answered, importedFailed, importedKnown].map((entry) => entry.withoutLastRating))
    const reviews = [
      { ...review('kanji:一:meaning', new Date(2026, 10, 25, 9, 0)), rating: 'Again' },
      { ...review('kanji:一:meaning', new Date(2026, 10, 26, 9, 0)), rating: 'Hard' },
    ].map((entry) => ({ ...entry, studyDay: studyDay(entry.answeredAt) }))
    await sprint2.table('reviews').bulkAdd(reviews)
    await sprint2.table('notes').add({ cardKey: 'kanji:持:meaning', text: 'confondu avec 寺' })
    sprint2.close()

    await db.open()

    expect(await db.cards.get('kanji:一:meaning')).toEqual(answered.card)
    expect(await db.cards.get('kanji:持:meaning')).toEqual({
      ...importedFailed.card,
      lastRating: 'Again',
    })
    expect(await db.cards.get('word:25:jp_fr')).toEqual({
      ...importedKnown.card,
      lastRating: 'Good',
    })
    expect(await db.reviews.toArray()).toEqual(
      reviews.map((entry) => expect.objectContaining(entry)),
    )
    expect(await db.notes.count()).toBe(1)
  })
})

describe('database upgrade to version 3', () => {
  it('keeps the cards and reviews and adds the notes table', async () => {
    db.close()
    await Dexie.delete('tango')
    const sprint2 = new Dexie('tango')
    sprint2.version(1).stores({ reviews: '++id, studyDay' })
    sprint2.version(2).stores({ cards: 'cardKey, due' })
    await sprint2.table('cards').add({ cardKey: 'kanji:一:meaning', due: new Date(2026, 10, 30) })
    await sprint2.table('reviews').add({ cardKey: 'kanji:一:meaning', studyDay: '2026-11-29' })
    sprint2.close()

    await db.open()

    expect(await db.cards.count()).toBe(1)
    expect(await db.reviews.count()).toBe(1)
    expect(await db.notes.count()).toBe(0)
  })
})

describe('database upgrade to version 2', () => {
  it('purges the Sprint 1 reviews and adds the cards table', async () => {
    db.close()
    await Dexie.delete('tango')
    const sprint1 = new Dexie('tango')
    sprint1.version(1).stores({ reviews: '++id, studyDay' })
    await sprint1.table('reviews').add({ cardKey: 'kanji:一:meaning', studyDay: '2026-11-29' })
    sprint1.close()

    await db.open()

    expect(await db.reviews.count()).toBe(0)
    expect(await db.cards.count()).toBe(0)
  })
})
