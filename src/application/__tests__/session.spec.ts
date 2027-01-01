// Must stay first: it installs the global indexedDB that Dexie needs when database.ts is imported.
import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { SessionRecord } from '../../domain/session/session-record.ts'
import { DEFAULT_SETTINGS } from '../../domain/settings/settings.ts'
import type { Card } from '../../domain/card/card.ts'
import {
  addSession,
  addToStudyList,
  db,
  saveReview,
  saveSettings,
} from '../../infrastructure/database.ts'
import { loadWords } from '../../infrastructure/reference-data.ts'
import {
  loadMostFailed,
  loadNewItemsToday,
  loadHomeCounts,
  loadStudyList,
  practiceScore,
  resumeSession,
  savePersonalNote,
  SessionInProgressError,
  settleLatestSession,
  startMostFailedSession,
  startSession,
  startStudyListPractice,
  typedAnswerMatches,
  wrongScriptMessage,
  type QuizItem,
  type Word,
} from '../session.ts'

const { ICHI, SAN, OTHERS } = vi.hoisted(() => {
  const kanji = (character: string, meaning: string, introductionRank: number) => ({
    character,
    meanings: [meaning],
    onReadings: [],
    kunReadings: [],
    strokeCount: 1,
    jlpt: 'N5' as const,
    parts: [{ glyph: character, meaning }],
    introductionRank,
  })
  return {
    ICHI: kanji('一', 'un', 1),
    SAN: kanji('三', 'trois', 2),
    // Enough kanji for the three wrong choices of a multiple choice question.
    OTHERS: [kanji('四', 'quatre', 3), kanji('五', 'cinq', 4)],
  }
})

// 二 stays out of the reference data: a question on it cannot be rebuilt.
vi.mock('../../infrastructure/reference-data.ts', () => ({
  loadKanji: () => Promise.resolve([ICHI, SAN, ...OTHERS]),
  loadWords: vi.fn(() => Promise.resolve([])),
}))

// Evening of study day 2026-11-29.
const NOW = new Date(2026, 10, 29, 20, 0)
const multipleChoice = { choices: ['un', 'deux', 'trois', 'quatre'], answer: 'un' }
const questions = ['kanji:一:meaning', 'kanji:二:meaning'].map((cardKey) => ({
  cardKey,
  multipleChoice,
}))
const interrupted: SessionRecord = {
  id: 'session-1',
  type: 'normal',
  startedAt: new Date(2026, 10, 29, 19, 0),
  questions,
}

function answer(cardKey: string, answeredAt: Date) {
  return saveReview({ cardKey, sessionId: 'session-1', answeredAt, path: 'L+', rating: 'Good' })
}

describe('startSession and loadHomeCounts', () => {
  beforeEach(async () => {
    await Promise.all(db.tables.map((table) => table.clear()))
  })

  it('compose from the saved settings, so that the home count matches the session (D87)', async () => {
    expect(await loadHomeCounts(NOW)).toMatchObject({ questions: 4, available: 4 })

    await saveSettings({ ...DEFAULT_SETTINGS, dailyNewKanji: 0 })

    expect(await loadHomeCounts(NOW)).toMatchObject({ questions: 0, available: 0 })
    expect((await startSession(NOW)).items).toEqual([])
  })

  it('give each question the status of its card as of the start: new without card (D130)', async () => {
    await db.cards.put({ ...failedCard('一', 0), due: new Date(2026, 10, 29, 8, 0) })

    const status = Object.fromEntries(
      (await startSession(NOW)).items.map((item) => [item.cardKey, item.status]),
    )

    expect(status['kanji:一:meaning']).toBe('inProgress')
    expect(status['kanji:三:meaning']).toBe('new')
  })

  it('count the answers of the day in normal sessions only against the daily limit (D127)', async () => {
    await saveSettings({ ...DEFAULT_SETTINGS, dailyMaxReviews: 100 })
    const startedAt = new Date(2026, 10, 29, 9, 0)
    await addSession({ id: 'normal', type: 'normal', startedAt })
    await addSession({ id: 'failed', type: 'mostFailed', startedAt })
    // A kanji out of the reference: its card leaves the 4 new kanji on offer.
    const review = (sessionId: string) =>
      saveReview({
        cardKey: 'kanji:六:meaning',
        sessionId,
        answeredAt: new Date(2026, 10, 29, 10, 0),
        path: 'L+',
        rating: 'Good',
      })
    for (let count = 0; count < 98; count++) await review('normal')
    for (let count = 0; count < 5; count++) await review('failed')

    expect(await loadHomeCounts(NOW)).toMatchObject({ questions: 2, available: 2 })
    expect((await startSession(NOW)).items).toHaveLength(2)
  })
})

describe('loadHomeCounts and loadNewItemsToday', () => {
  beforeEach(async () => {
    vi.mocked(loadWords).mockResolvedValue([])
    await Promise.all(db.tables.map((table) => table.clear()))
  })

  it('count and list the new items of the whole day, beyond the session size (D128)', async () => {
    await saveSettings({ ...DEFAULT_SETTINGS, maxSessionQuestions: 10, dailyNewKanji: 3 })

    expect(await loadHomeCounts(NOW)).toEqual({
      questions: 3,
      available: 3,
      session: { kanji: 3, jp_fr: 0, fr_jp: 0, reading: 0 },
      newToday: { kanji: 3, jp_fr: 0, fr_jp: 0, reading: 0 },
      studyList: { kanji: 0, jp_fr: 0, fr_jp: 0, reading: 0 },
    })
    expect(await loadNewItemsToday(NOW)).toEqual([
      expect.objectContaining({
        cardKey: 'kanji:一:meaning',
        kanji: ICHI,
        status: 'new',
        notes: [],
      }),
      expect.objectContaining({ cardKey: 'kanji:三:meaning', kanji: SAN, status: 'new' }),
      expect.objectContaining({ cardKey: 'kanji:四:meaning', status: 'new' }),
    ])
  })

  it('count each kind: kanji, words, fr_jp items and readings (D128)', async () => {
    const word = (rank: number): Word => ({
      rank,
      kanjiForm: `一${rank}`,
      reading: 'いち',
      category: 'nom',
      translation: `un ${rank}`,
      example: '',
      exampleTranslation: '',
      remark: null,
      kanaUsual: false,
      homograph: false,
      prerequisiteKanji: ['一'],
      furigana: null,
      nonJoyo: false,
      particleNote: null,
    })
    vi.mocked(loadWords).mockResolvedValue([word(1), word(2), word(3)])
    const known = (cardKey: string, stability: number): Card => ({
      ...failedCard('一', 0),
      cardKey,
      stability,
    })
    // 一 and word 1 known, word 2 seen: word 1 gets its fr_jp item, word 2 its reading.
    await db.cards.bulkPut([
      known('kanji:一:meaning', 7),
      known('word:1:jp_fr', 7),
      known('word:2:jp_fr', 5),
    ])

    const counts = await loadHomeCounts(NOW)
    expect(counts.newToday).toEqual({ kanji: 3, jp_fr: 1, fr_jp: 1, reading: 1 })
    expect(counts.session).toEqual(counts.newToday)
    expect((await loadNewItemsToday(NOW)).map((item) => item.cardKey)).toEqual([
      'word:3:jp_fr',
      'word:1:fr_jp',
      'word:2:reading',
      'kanji:三:meaning',
      'kanji:四:meaning',
      'kanji:五:meaning',
    ])
  })

  it('offer none once the daily limit is reached (D127)', async () => {
    await saveSettings({ ...DEFAULT_SETTINGS, dailyMaxReviews: 100 })
    await addSession({ id: 'session-1', type: 'normal', startedAt: NOW })
    // A kanji out of the reference: its card leaves the 4 new kanji on offer.
    for (let count = 0; count < 100; count++) await answer('kanji:六:meaning', NOW)

    expect((await loadHomeCounts(NOW)).newToday).toEqual({
      kanji: 0,
      jp_fr: 0,
      fr_jp: 0,
      reading: 0,
    })
    expect(await loadNewItemsToday(NOW)).toEqual([])
  })
})

/** A kanji card answered yesterday, due in a week, forgotten `lapses` times. */
function failedCard(character: string, lapses: number): Card {
  return {
    cardKey: `kanji:${character}:meaning`,
    state: 'review',
    due: new Date(2026, 11, 6, 20, 0),
    stability: 5,
    difficulty: 5,
    scheduledDays: 7,
    learningSteps: 0,
    reps: lapses + 2,
    lapses,
    lastReview: new Date(2026, 10, 28, 20, 0),
    lastRating: 'Good',
  }
}

describe('the personal list (D131)', () => {
  const earlier = new Date(2026, 10, 28, 9, 0)
  const later = new Date(2026, 10, 29, 9, 0)

  beforeEach(async () => {
    vi.mocked(loadWords).mockResolvedValue([])
    await Promise.all(db.tables.map((table) => table.clear()))
  })

  it('lists its items most recently added first, with their details', async () => {
    await addToStudyList('kanji:一:meaning', earlier)
    await addToStudyList('kanji:三:meaning', later)
    await savePersonalNote('kanji:三:meaning', 'confondu avec 二')

    expect(await loadStudyList()).toEqual([
      expect.objectContaining({
        cardKey: 'kanji:三:meaning',
        kanji: SAN,
        status: 'new',
        personalNote: 'confondu avec 二',
        inStudyList: true,
      }),
      expect.objectContaining({ cardKey: 'kanji:一:meaning', inStudyList: true }),
    ])
  })

  it('skips a card that is no longer in the reference, and counts the others by kind', async () => {
    await addToStudyList('kanji:二:meaning', later)
    await addToStudyList('kanji:一:meaning', earlier)

    expect(await loadStudyList()).toHaveLength(1)
    expect((await loadHomeCounts(NOW)).studyList).toEqual({
      kanji: 1,
      jp_fr: 0,
      fr_jp: 0,
      reading: 0,
    })
    // It stays in the database.
    expect(await db.studyList.count()).toBe(2)
  })

  it('flags the items of a session that are in the list, and leaves the quotas alone', async () => {
    await addToStudyList('kanji:三:meaning', later)

    const { items } = await startSession(NOW)

    expect(Object.fromEntries(items.map((item) => [item.cardKey, item.inStudyList]))).toEqual({
      'kanji:一:meaning': false,
      'kanji:三:meaning': true,
      'kanji:四:meaning': false,
      'kanji:五:meaning': false,
    })
    expect(await loadHomeCounts(NOW)).toMatchObject({ questions: 4, available: 4 })
  })

  it('practises every item of the list, shuffled, storing nothing, even beside a resumable session (D150)', async () => {
    await saveSettings({ ...DEFAULT_SETTINGS, maxSessionQuestions: 1 })
    await addSession(interrupted)
    await addToStudyList('kanji:一:meaning', earlier)
    await addToStudyList('kanji:三:meaning', later)
    // The list order is 三, 一: this draw swaps the two.
    vi.spyOn(Math, 'random').mockReturnValue(0)

    const practice = await startStudyListPractice()

    vi.restoreAllMocks()
    expect(practice.practice).toBe(true)
    expect(practice.items.map((item) => item.cardKey)).toEqual([
      'kanji:一:meaning',
      'kanji:三:meaning',
    ])
    expect(practice.items[0]?.multipleChoice.answer).toBe('un')
    expect(await db.sessions.count()).toBe(1)
    expect(await db.reviews.count()).toBe(0)
    expect(await settleLatestSession(NOW)).toEqual({ id: 'session-1', questions, position: 0 })
  })

  it('scores a practice out of 20 like a session, from its answers in memory (D150)', () => {
    // L+, Q+ and ?: (1 + 0.5) / 3 × 20.
    expect(
      practiceScore([
        { claim: 'know', wasRight: true },
        { claim: 'unsure', wasRight: true },
        { claim: 'dontKnow' },
      ]),
    ).toBe(10)
  })
})

describe('the next review and the success of an item (D139)', () => {
  beforeEach(async () => {
    vi.mocked(loadWords).mockResolvedValue([])
    await Promise.all(db.tables.map((table) => table.clear()))
  })

  it('gives the due date and the answers not rated Again of an answered card', async () => {
    await addToStudyList('kanji:一:meaning', new Date(2026, 10, 28, 9, 0))
    await addToStudyList('kanji:三:meaning', new Date(2026, 10, 29, 9, 0))
    const answers = ['L+', 'Q+', 'Q-'] as const
    for (const [minute, path] of answers.entries())
      await saveReview({
        cardKey: 'kanji:一:meaning',
        sessionId: 'session-1',
        answeredAt: new Date(2026, 10, 29, 19, minute),
        path,
        rating: 'Good',
      })

    const [san, ichi] = await loadStudyList()

    expect(ichi).toMatchObject({ due: expect.any(Date), success: { right: 2, answers: 3 } })
    expect(ichi?.due).toEqual((await db.cards.get('kanji:一:meaning'))?.due)
    expect(san).toMatchObject({ due: null, success: null })
  })

  it('gives the due date alone of a card without reviews, such as an imported one', async () => {
    await db.cards.put(failedCard('一', 1))
    await addToStudyList('kanji:一:meaning', NOW)

    expect(await loadStudyList()).toEqual([
      expect.objectContaining({ due: failedCard('一', 1).due, success: null }),
    ])
  })
})

describe('loadMostFailed and startMostFailedSession', () => {
  beforeEach(async () => {
    await Promise.all(db.tables.map((table) => table.clear()))
    // 三 is introduced after 一 but has the higher lapse rate: it comes first.
    await db.cards.bulkPut([failedCard('一', 1), failedCard('三', 2)])
  })

  it('lists the forgotten items, highest lapse rate first, with their details', async () => {
    expect(await loadMostFailed(NOW)).toEqual([
      expect.objectContaining({
        cardKey: 'kanji:三:meaning',
        kanji: SAN,
        lapses: 2,
        reviews: 4,
        lapseRate: 50,
        notes: [],
      }),
      expect.objectContaining({
        cardKey: 'kanji:一:meaning',
        kanji: ICHI,
        lapses: 1,
        reviews: 3,
        lapseRate: 33,
        notes: [],
      }),
    ])
  })

  it('stores a mostFailed session asking them in that order, unshuffled', async () => {
    // A shuffle would swap the two questions with this draw.
    vi.spyOn(Math, 'random').mockReturnValue(0)
    const listed = await loadMostFailed(NOW)

    const session = await startMostFailedSession(NOW)

    const keys = listed.map((item) => item.cardKey)
    expect(session.items.map((item) => item.cardKey)).toEqual(keys)
    expect(session.items).toEqual(listed.map((item) => expect.objectContaining(item)))
    const stored = await db.sessions.get(session.id)
    expect(stored).toMatchObject({ type: 'mostFailed', startedAt: NOW })
    expect(stored?.questions?.map((question) => question.cardKey)).toEqual(keys)
    vi.restoreAllMocks()
  })

  it.each([
    ['startMostFailedSession', startMostFailedSession],
    ['startSession', startSession],
  ])(
    '%s refuses to start while a session is resumable, storing nothing (D79)',
    async (_, start) => {
      await addSession(interrupted)

      await expect(start(NOW)).rejects.toThrow(SessionInProgressError)

      expect(await db.sessions.count()).toBe(1)
      expect(await settleLatestSession(NOW)).toEqual({ id: 'session-1', questions, position: 0 })
    },
  )
})

describe('settleLatestSession', () => {
  beforeEach(async () => {
    await Promise.all(db.tables.map((table) => table.clear()))
  })

  it('offers the latest session interrupted today at its first unanswered question', async () => {
    await addSession(interrupted)
    await answer('kanji:一:meaning', new Date(2026, 10, 29, 19, 1))

    expect(await settleLatestSession(NOW)).toEqual({ id: 'session-1', questions, position: 1 })
  })

  it('finishes at its last answer a session of the day whose questions are all answered', async () => {
    await addSession(interrupted)
    await answer('kanji:一:meaning', new Date(2026, 10, 29, 19, 1))
    await answer('kanji:二:meaning', new Date(2026, 10, 29, 19, 2))

    expect(await settleLatestSession(NOW)).toBeNull()
    expect(await db.sessions.get('session-1')).toEqual({
      id: 'session-1',
      type: 'normal',
      startedAt: interrupted.startedAt,
      endedAt: new Date(2026, 10, 29, 19, 2),
      score: 20,
    })
  })

  it('leaves a session of a previous study day interrupted', async () => {
    await addSession(interrupted)
    await answer('kanji:一:meaning', new Date(2026, 10, 29, 19, 1))
    await answer('kanji:二:meaning', new Date(2026, 10, 29, 19, 2))

    expect(await settleLatestSession(new Date(2026, 10, 30, 4, 0))).toBeNull()
    expect(await db.sessions.get('session-1')).toEqual(interrupted)
  })
})

describe('resumeSession', () => {
  beforeEach(async () => {
    await Promise.all(db.tables.map((table) => table.clear()))
  })

  it('rebuilds every question in its stored order, with its stored choices and notes', async () => {
    const session = { ...interrupted, questions: questions.slice(0, 1) }
    await addSession(session)
    await db.notes.bulkAdd([
      { cardKey: 'kanji:一:meaning', text: 'confondu avec 二' },
      { cardKey: 'kanji:一:meaning', text: 'Historique : 1:L- sens' },
    ])

    expect(
      await resumeSession({ id: 'session-1', questions: session.questions, position: 0 }),
    ).toEqual({
      id: 'session-1',
      items: [
        {
          kind: 'kanji',
          cardKey: 'kanji:一:meaning',
          kanji: ICHI,
          multipleChoice,
          status: 'new',
          notes: ['Historique : 1:L- sens'],
          personalNote: 'confondu avec 二',
          seenWords: [],
          frenchQuestion: null,
          inStudyList: false,
          due: null,
          success: null,
        },
      ],
    })
  })

  it('abandons a session it cannot rebuild, which is then never offered again', async () => {
    // 二 is missing from the reference data, as after a correction of the data.
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    await addSession(interrupted)

    expect(await resumeSession({ id: 'session-1', questions, position: 0 })).toBeNull()

    expect(error).toHaveBeenCalledWith(new Error('No kanji or word for card kanji:二:meaning'))
    const { id, type, startedAt } = interrupted
    expect(await db.sessions.get('session-1')).toEqual({ id, type, startedAt })
    expect(await settleLatestSession(NOW)).toBeNull()
  })
})

describe('typedAnswerMatches', () => {
  const word: Word = {
    rank: 224,
    kanjiForm: '子供',
    reading: 'こども',
    category: 'nom',
    translation: 'enfant',
    example: '子供は何人いますか。',
    exampleTranslation: 'Combien d’enfants avez-vous ?',
    remark: null,
    kanaUsual: false,
    homograph: false,
    prerequisiteKanji: ['子', '供'],
    furigana: [{ text: '子供', reading: 'こども' }],
    nonJoyo: false,
    particleNote: null,
  }
  const details = {
    multipleChoice,
    status: 'new' as const,
    notes: [],
    personalNote: '',
    seenWords: [],
    frenchQuestion: null,
    inStudyList: false,
    due: null,
    success: null,
  }
  const jpFr: QuizItem = {
    kind: 'word',
    facet: 'jp_fr',
    cardKey: 'word:224:jp_fr',
    word,
    ...details,
  }
  const frJp: QuizItem = { ...jpFr, facet: 'fr_jp', cardKey: 'word:224:fr_jp' }

  it('checks a jp_fr word against its translation', () => {
    expect(typedAnswerMatches(jpFr, 'Enfant')).toBe(true)
    expect(typedAnswerMatches(jpFr, 'こども')).toBe(false)
  })

  it('checks a fr_jp word against its kanji form and its reading, in either kana (D101)', () => {
    expect(typedAnswerMatches(frJp, '子供')).toBe(true)
    expect(typedAnswerMatches(frJp, 'こども')).toBe(true)
    expect(typedAnswerMatches(frJp, 'コドモ')).toBe(true)
    expect(typedAnswerMatches(frJp, '子')).toBe(false)
    expect(typedAnswerMatches(frJp, 'enfant')).toBe(false)
  })

  it('checks a reading against the reading only, in either kana and width (D117)', () => {
    const reading: QuizItem = { ...jpFr, facet: 'reading', cardKey: 'word:224:reading' }

    expect(typedAnswerMatches(reading, 'こども')).toBe(true)
    expect(typedAnswerMatches(reading, 'コドモ')).toBe(true)
    expect(typedAnswerMatches(reading, 'ｺﾄﾞﾓ')).toBe(true)
    expect(typedAnswerMatches(reading, '子供')).toBe(false)
    expect(typedAnswerMatches(reading, 'enfant')).toBe(false)
  })

  it('names what each question expects when the script is wrong (D143)', () => {
    const reading: QuizItem = { ...jpFr, facet: 'reading', cardKey: 'word:224:reading' }
    const kanji: QuizItem = { kind: 'kanji', cardKey: 'kanji:一:meaning', kanji: ICHI, ...details }

    expect(wrongScriptMessage(reading, '子供')).toBe('Lecture attendue')
    expect(wrongScriptMessage(frJp, 'enfant')).toBe('Traduction en japonais attendue')
    expect(wrongScriptMessage(jpFr, 'こども')).toBe('Traduction en français attendue')
    expect(wrongScriptMessage(kanji, 'いち')).toBe('Sens en français attendu')
    expect(wrongScriptMessage(reading, 'こども')).toBeNull()
    expect(wrongScriptMessage(kanji, 'un')).toBeNull()
  })
})
