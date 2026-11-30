// Must stay first: it installs the global indexedDB that Dexie needs when database.ts is imported.
import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { SessionRecord } from '../../domain/learning/session-record.ts'
import { DEFAULT_SETTINGS } from '../../domain/learning/settings.ts'
import { addSession, db, saveReview, saveSettings } from '../../infrastructure/database.ts'
import { nextSessionSize, resumeSession, settleLatestSession, startSession } from '../session.ts'

const { ICHI } = vi.hoisted(() => ({
  ICHI: {
    character: '一',
    meanings: ['un'],
    onReadings: ['イチ'],
    kunReadings: ['ひと'],
    strokeCount: 1,
    jlpt: 5,
    parts: ['一'],
    introductionRank: 1,
  },
}))

vi.mock('../../infrastructure/reference-data.ts', () => ({
  loadKanji: () => Promise.resolve([ICHI]),
  loadWords: () => Promise.resolve([]),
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

describe('startSession and nextSessionSize', () => {
  beforeEach(async () => {
    await Promise.all(db.tables.map((table) => table.clear()))
  })

  it('compose from the saved settings, so that the home count matches the session (D87)', async () => {
    expect(await nextSessionSize(NOW)).toEqual({ questions: 1, available: 1 })

    await saveSettings({ ...DEFAULT_SETTINGS, dailyNewKanji: 0 })

    expect(await nextSessionSize(NOW)).toEqual({ questions: 0, available: 0 })
    expect((await startSession(NOW)).items).toEqual([])
  })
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

  it('rebuilds every question in its stored order, with its stored choices', async () => {
    const session = { ...interrupted, questions: questions.slice(0, 1) }
    await addSession(session)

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
          notes: [],
          seenWords: [],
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
