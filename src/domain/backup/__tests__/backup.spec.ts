import { describe, expect, it } from 'vitest'
import { backupFileName, parseBackup, serializeBackup, type UserData } from '../backup.ts'
import { reviewCard } from '../../card/card.ts'
import { HISTORY_NOTE_PREFIX, NOTE_MAX_LENGTH } from '../../card/card-note.ts'
import { DEFAULT_SETTINGS } from '../../settings/settings.ts'

const firstAnswer = new Date(2026, 10, 28, 19, 0)
const card = reviewCard(
  undefined,
  {
    cardKey: 'kanji:言:meaning',
    answeredAt: firstAnswer,
    rating: 'Good',
  },
  90,
)

const USER_DATA: UserData = {
  cards: [card],
  reviews: [
    {
      cardKey: 'kanji:言:meaning',
      sessionId: 'session-1',
      answeredAt: firstAnswer,
      path: 'L+',
      rating: 'Good',
      typedAnswer: 'dire',
    },
    {
      cardKey: 'word:25:jp_fr',
      sessionId: 'session-2',
      answeredAt: new Date(2026, 10, 29, 8, 15, 30, 250),
      path: '?',
      rating: 'Again',
    },
  ],
  notes: [{ cardKey: 'kanji:言:meaning', text: 'confondu avec 語' }],
  sessions: [
    {
      id: 'session-1',
      type: 'normal',
      startedAt: new Date(2026, 10, 28, 18, 55),
      endedAt: firstAnswer,
      score: 20 / 3,
    },
    // Interrupted: no end, no score (D75).
    { id: 'session-2', type: 'mostFailed', startedAt: new Date(2026, 10, 29, 8, 15) },
  ],
  studyList: [
    { cardKey: 'kanji:言:meaning', addedAt: new Date(2026, 10, 29, 9, 0) },
    { cardKey: 'word:25:jp_fr', addedAt: new Date(2026, 10, 30, 21, 30, 15, 500) },
  ],
  settings: {
    ...DEFAULT_SETTINGS,
    dailyNewReading: 7,
    maxSessionQuestions: 30,
    dailyMaxReviews: 200,
    targetRetention: 85,
    theme: 'dark',
  },
}

// What a file from before the settings gives back: no settings, so the stored ones stay (D91); and
// no list, so it is emptied (D131).
const WITHOUT_SETTINGS = {
  cards: USER_DATA.cards,
  reviews: USER_DATA.reviews,
  notes: USER_DATA.notes,
  sessions: USER_DATA.sessions,
  studyList: [],
}

const exportedAt = new Date(2026, 10, 30, 21, 45)

/** The backup file as JSON.parse reads it, with the given fields of its first entries replaced. */
function backupFile(
  overrides: {
    readonly root?: Record<string, unknown>
    readonly card?: Record<string, unknown>
    readonly review?: Record<string, unknown>
    readonly note?: Record<string, unknown>
    readonly session?: Record<string, unknown>
    readonly studyListEntry?: Record<string, unknown>
    readonly settings?: Record<string, unknown>
  } = {},
): Record<string, unknown> {
  const file = JSON.parse(serializeBackup(USER_DATA, exportedAt)) as {
    cards: Record<string, unknown>[]
    reviews: Record<string, unknown>[]
    notes: Record<string, unknown>[]
    sessions: Record<string, unknown>[]
    studyList?: Record<string, unknown>[]
    settings: Record<string, unknown>
  }
  const [firstCard, ...otherCards] = file.cards
  const [firstReview, ...otherReviews] = file.reviews
  const [firstNote, ...otherNotes] = file.notes
  const [firstSession, ...otherSessions] = file.sessions
  const [firstListed, ...otherListed] = file.studyList ?? []
  const version = overrides.root?.version
  // A file from before version 9 has no list: a key there would be refused (D131).
  const hasList = typeof version !== 'number' || version >= 9
  if (!hasList) delete file.studyList
  return {
    ...file,
    ...(hasList && {
      studyList: [{ ...firstListed, ...overrides.studyListEntry }, ...otherListed],
    }),
    cards: [{ ...firstCard, ...overrides.card }, ...otherCards],
    reviews: [{ ...firstReview, ...overrides.review }, ...otherReviews],
    notes: [{ ...firstNote, ...overrides.note }, ...otherNotes],
    sessions: [{ ...firstSession, ...overrides.session }, ...otherSessions],
    settings: { ...file.settings, ...overrides.settings },
    ...overrides.root,
  }
}

describe('serializeBackup', () => {
  it('writes the format version, the export date and every user table, dates in ISO form', () => {
    expect(JSON.parse(serializeBackup(USER_DATA, exportedAt))).toEqual({
      version: 9,
      exportedAt: exportedAt.toISOString(),
      cards: [
        {
          ...card,
          due: card.due.toISOString(),
          lastReview: firstAnswer.toISOString(),
        },
      ],
      reviews: [
        { ...USER_DATA.reviews[0], answeredAt: firstAnswer.toISOString() },
        { ...USER_DATA.reviews[1], answeredAt: '2026-11-29T07:15:30.250Z' },
      ],
      notes: USER_DATA.notes,
      sessions: [
        {
          ...USER_DATA.sessions[0],
          startedAt: '2026-11-28T17:55:00.000Z',
          endedAt: firstAnswer.toISOString(),
        },
        { ...USER_DATA.sessions[1], startedAt: '2026-11-29T07:15:00.000Z' },
      ],
      studyList: [
        { cardKey: 'kanji:言:meaning', addedAt: '2026-11-29T08:00:00.000Z' },
        { cardKey: 'word:25:jp_fr', addedAt: '2026-11-30T20:30:15.500Z' },
      ],
      settings: USER_DATA.settings,
    })
  })

  it('leaves out the questions stored to resume a session (D80)', () => {
    const [finished, interrupted] = USER_DATA.sessions
    if (!finished || !interrupted) throw new Error('two sessions expected')
    const questions = [
      { cardKey: 'word:25:jp_fr', multipleChoice: { choices: ['a', 'b', 'c', 'd'], answer: 'a' } },
    ]
    const userData = { ...USER_DATA, sessions: [finished, { ...interrupted, questions }] }

    expect(JSON.parse(serializeBackup(userData, exportedAt))).toEqual(
      JSON.parse(serializeBackup(USER_DATA, exportedAt)),
    )
  })
})

describe('backupFileName', () => {
  it('names the file after the study day of the export', () => {
    expect(backupFileName(exportedAt)).toBe('tango-backup-2026-11-30.json.gz')
  })
})

describe('parseBackup', () => {
  it('reads back exactly what was written, every date a Date', () => {
    const userData = parseBackup(JSON.parse(serializeBackup(USER_DATA, exportedAt)))

    expect(userData).toEqual(USER_DATA)
    const [restoredCard] = userData.cards
    expect(restoredCard?.due).toBeInstanceOf(Date)
    expect(restoredCard?.lastReview).toBeInstanceOf(Date)
    expect(userData.reviews.map((review) => review.answeredAt)).toEqual([
      expect.any(Date),
      expect.any(Date),
    ])
  })

  it('reads a version 1 file, whose cards have no last rating, as the database upgrade does', () => {
    // 学 has no review, like a card imported from the old progress file (D52): its one-day interval means Again (D58).
    const failedCard = reviewCard(
      undefined,
      {
        cardKey: 'kanji:学:meaning',
        answeredAt: firstAnswer,
        rating: 'Again',
      },
      90,
    )
    const versionOne = (entry: Record<string, unknown>) => {
      const stored = { ...entry }
      delete stored.lastRating
      return stored
    }
    const file = JSON.parse(
      serializeBackup({ ...USER_DATA, cards: [card, failedCard] }, exportedAt),
    ) as {
      cards: Record<string, unknown>[]
      sessions?: unknown
      settings?: unknown
      studyList?: unknown
    }
    delete file.sessions
    delete file.settings
    delete file.studyList

    const userData = parseBackup({ ...file, version: 1, cards: file.cards.map(versionOne) })

    expect(userData).toStrictEqual({ ...WITHOUT_SETTINGS, cards: [card, failedCard], sessions: [] })
  })

  it('reads a version 2 file, which has no sessions, as having none', () => {
    const file = backupFile({ root: { version: 2 } })
    delete file.sessions
    delete file.settings

    expect(parseBackup(file)).toStrictEqual({ ...WITHOUT_SETTINGS, sessions: [] })
  })

  it('reads a version 3 file, which has no settings, as leaving the settings as they are', () => {
    const file = backupFile({ root: { version: 3 } })
    delete file.settings

    expect(parseBackup(file)).toStrictEqual(WITHOUT_SETTINGS)
  })

  it('reads a version 4 file, which has no fr_jp quota nor theme, as leaving the stored ones', () => {
    const file = backupFile({ root: { version: 4 } })
    const { dailyNewFrJp, theme, dailyNewReading, dailyMaxReviews, ...versionFourSettings } =
      USER_DATA.settings
    file.settings = versionFourSettings

    expect([dailyNewFrJp, theme, dailyNewReading, dailyMaxReviews]).toEqual([10, 'dark', 7, 200])
    expect(parseBackup(file)).toStrictEqual({ ...WITHOUT_SETTINGS, settings: versionFourSettings })
  })

  it('rejects a fr_jp quota in a version 4 file', () => {
    const file = backupFile({ root: { version: 4 } })
    delete (file.settings as Record<string, unknown>).theme
    delete (file.settings as Record<string, unknown>).dailyNewReading
    delete (file.settings as Record<string, unknown>).dailyMaxReviews

    expect(() => parseBackup(file)).toThrow(
      new Error('« settings » : clé inattendue « dailyNewFrJp »'),
    )
  })

  it('checks the other settings of a version 4 file', () => {
    const file = backupFile({ root: { version: 4 }, settings: { targetRetention: 0.9 } })
    delete (file.settings as Record<string, unknown>).dailyNewFrJp
    delete (file.settings as Record<string, unknown>).theme
    delete (file.settings as Record<string, unknown>).dailyNewReading
    delete (file.settings as Record<string, unknown>).dailyMaxReviews

    expect(() => parseBackup(file)).toThrow(
      new Error('« settings » : Rétention cible : nombre entier de 70 à 97 % attendu'),
    )
  })

  it('reads a version 5 file, which has no theme, as leaving the stored one as it is (D107)', () => {
    const file = backupFile({ root: { version: 5 } })
    const { theme, dailyNewReading, dailyMaxReviews, ...versionFiveSettings } = USER_DATA.settings
    file.settings = versionFiveSettings

    expect([theme, dailyNewReading, dailyMaxReviews]).toEqual(['dark', 7, 200])
    expect(parseBackup(file)).toStrictEqual({ ...WITHOUT_SETTINGS, settings: versionFiveSettings })
  })

  it('rejects a theme in a version 5 file', () => {
    const file = backupFile({ root: { version: 5 } })
    delete (file.settings as Record<string, unknown>).dailyNewReading
    delete (file.settings as Record<string, unknown>).dailyMaxReviews

    expect(() => parseBackup(file)).toThrow(new Error('« settings » : clé inattendue « theme »'))
  })

  it('checks the other settings of a version 5 file', () => {
    const file = backupFile({ root: { version: 5 }, settings: { targetRetention: 0.9 } })
    delete (file.settings as Record<string, unknown>).theme
    delete (file.settings as Record<string, unknown>).dailyNewReading
    delete (file.settings as Record<string, unknown>).dailyMaxReviews

    expect(() => parseBackup(file)).toThrow(
      new Error('« settings » : Rétention cible : nombre entier de 70 à 97 % attendu'),
    )
  })

  it('reads a version 6 file, which has no reading quota, as leaving the stored one (D117)', () => {
    const file = backupFile({ root: { version: 6 } })
    const { dailyNewReading, dailyMaxReviews, ...versionSixSettings } = USER_DATA.settings
    file.settings = versionSixSettings

    expect([dailyNewReading, dailyMaxReviews]).toEqual([7, 200])
    expect(parseBackup(file)).toStrictEqual({ ...WITHOUT_SETTINGS, settings: versionSixSettings })
  })

  it('rejects a reading quota in a version 6 file', () => {
    const file = backupFile({ root: { version: 6 } })
    delete (file.settings as Record<string, unknown>).dailyMaxReviews

    expect(() => parseBackup(file)).toThrow(
      new Error('« settings » : clé inattendue « dailyNewReading »'),
    )
  })

  it('reads a version 7 file, which has no daily review limit, as leaving the stored one (D127)', () => {
    const file = backupFile({ root: { version: 7 } })
    const { dailyMaxReviews, ...versionSevenSettings } = USER_DATA.settings
    file.settings = versionSevenSettings

    expect(dailyMaxReviews).toBe(200)
    expect(parseBackup(file)).toStrictEqual({ ...WITHOUT_SETTINGS, settings: versionSevenSettings })
  })

  it('rejects a daily review limit in a version 7 file', () => {
    const file = backupFile({ root: { version: 7 } })

    expect(() => parseBackup(file)).toThrow(
      new Error('« settings » : clé inattendue « dailyMaxReviews »'),
    )
  })

  it('checks the other settings of a version 7 file', () => {
    const file = backupFile({ root: { version: 7 }, settings: { targetRetention: 0.9 } })
    delete (file.settings as Record<string, unknown>).dailyMaxReviews

    expect(() => parseBackup(file)).toThrow(
      new Error('« settings » : Rétention cible : nombre entier de 70 à 97 % attendu'),
    )
  })

  it.each([1, 2])('rejects sessions in a version %i file', (version) => {
    const file = backupFile({ root: { version } })
    delete file.settings

    expect(() => parseBackup(file)).toThrow(new Error('clé inattendue « sessions »'))
  })

  it.each([1, 2, 3, 4, 5, 6, 7, 8])('rejects a study list in a version %i file', (version) => {
    const file: Record<string, unknown> = { ...backupFile({ root: { version } }), studyList: [] }
    if (version < 4) delete file.settings
    if (version < 3) delete file.sessions

    expect(() => parseBackup(file)).toThrow(new Error('clé inattendue « studyList »'))
  })

  it('reads a version 8 file, which has no list, as emptying it (D131)', () => {
    const file = backupFile({ root: { version: 8 } })

    expect(parseBackup(file)).toStrictEqual({ ...WITHOUT_SETTINGS, settings: USER_DATA.settings })
  })

  it.each([1, 2, 3])('rejects settings in a version %i file', (version) => {
    const file = backupFile({ root: { version } })
    delete file.sessions

    expect(() => parseBackup(file)).toThrow(new Error('clé inattendue « settings »'))
  })

  it('takes the last rating of a version 1 card from its latest review, not from its interval', () => {
    // The interval alone cannot tell Hard (D58): only the review can give it back.
    const hardCard = reviewCard(
      undefined,
      {
        cardKey: 'kanji:言:meaning',
        answeredAt: firstAnswer,
        rating: 'Hard',
      },
      90,
    )
    const file = backupFile({
      root: { version: 1 },
      card: JSON.parse(JSON.stringify(hardCard)) as Record<string, unknown>,
      review: { rating: 'Hard', path: 'Q+' },
    }) as { cards: Record<string, unknown>[]; sessions?: unknown; settings?: unknown }
    delete file.cards[0]?.lastRating
    delete file.sessions
    delete file.settings

    expect(parseBackup(file).cards).toEqual([hardCard])
  })

  it('rejects a last rating in a version 1 card', () => {
    const file = backupFile({ root: { version: 1 } })
    delete file.sessions
    delete file.settings

    expect(() => parseBackup(file)).toThrow(new Error('carte n° 1 : clé inattendue « lastRating »'))
  })

  it('leaves out the typed answer of a review that has none', () => {
    const userData = parseBackup(backupFile())

    expect(userData.reviews[1]).not.toHaveProperty('typedAnswer')
  })

  it('reads a fr_jp card, asked from French to Japanese (#56)', () => {
    const [restoredCard] = parseBackup(backupFile({ card: { cardKey: 'word:25:fr_jp' } })).cards

    expect(restoredCard?.cardKey).toBe('word:25:fr_jp')
  })

  it('reads a reading card, asked from the kanji form of a word (#92)', () => {
    const [restoredCard] = parseBackup(backupFile({ card: { cardKey: 'word:25:reading' } })).cards

    expect(restoredCard?.cardKey).toBe('word:25:reading')
  })

  it('accepts empty tables', () => {
    const empty = { cards: [], reviews: [], notes: [], sessions: [], studyList: [] }

    expect(parseBackup(backupFile({ root: empty }))).toEqual({
      ...empty,
      settings: USER_DATA.settings,
    })
  })

  it.each([
    [[], 'le fichier doit contenir un objet JSON'],
    [
      { ...backupFile(), version: 10 },
      'version 1, 2, 3, 4, 5, 6, 7, 8 ou 9 attendue, trouvée « 10 »',
    ],
    [
      { ...backupFile(), version: undefined },
      'version 1, 2, 3, 4, 5, 6, 7, 8 ou 9 attendue, trouvée « undefined »',
    ],
    [
      { ...backupFile(), exportedAt: 'yesterday' },
      '« exportedAt » : date ISO attendue, trouvée « yesterday »',
    ],
    [{ ...backupFile(), theme: 'dark' }, 'clé inattendue « theme »'],
    [{ ...backupFile(), settings: undefined }, '« settings » : objet attendu'],
    [{ ...backupFile(), reviews: {} }, '« reviews » : tableau attendu'],
    [{ ...backupFile(), sessions: undefined }, '« sessions » : tableau attendu'],
    [{ ...backupFile(), studyList: undefined }, '« studyList » : tableau attendu'],
  ])('rejects a malformed file root', (file, message) => {
    expect(() => parseBackup(file)).toThrow(new Error(message))
  })

  it.each([
    [
      { cardKey: 'kanji:言語:meaning' },
      '« cardKey » : clé de carte invalide « kanji:言語:meaning »',
    ],
    [
      { state: 'mastered' },
      '« state » : new, learning, review ou relearning attendu, trouvé « mastered »',
    ],
    [{ due: '2026-11-30' }, '« due » : date ISO attendue, trouvée « 2026-11-30 »'],
    [
      { due: '2026-02-30T10:00:00.000Z' },
      '« due » : date ISO attendue, trouvée « 2026-02-30T10:00:00.000Z »',
    ],
    [
      { lastReview: 1764352800000 },
      '« lastReview » : date ISO attendue, trouvée « 1764352800000 »',
    ],
    [{ lastReview: undefined }, '« lastReview » : date ISO attendue, trouvée « undefined »'],
    [{ stability: '2.3' }, '« stability » : nombre positif ou nul attendu, trouvé « 2.3 »'],
    [{ difficulty: -1 }, '« difficulty » : nombre positif ou nul attendu, trouvé « -1 »'],
    [{ scheduledDays: 1.5 }, '« scheduledDays » : entier positif ou nul attendu, trouvé « 1.5 »'],
    [{ learningSteps: null }, '« learningSteps » : entier positif ou nul attendu, trouvé « null »'],
    [{ reps: -1 }, '« reps » : entier positif ou nul attendu, trouvé « -1 »'],
    [{ lapses: '0' }, '« lapses » : entier positif ou nul attendu, trouvé « 0 »'],
    [{ lastRating: 'Easy' }, '« lastRating » : Again, Hard ou Good attendu, trouvé « Easy »'],
    [
      { lastRating: undefined },
      '« lastRating » : Again, Hard ou Good attendu, trouvé « undefined »',
    ],
    [{ elapsed_days: 0 }, 'clé inattendue « elapsed_days »'],
  ])('rejects a card with %o', (card, message) => {
    expect(() => parseBackup(backupFile({ card }))).toThrow(new Error(`carte n° 1 : ${message}`))
  })

  it('rejects an entry that is not an object', () => {
    expect(() => parseBackup({ ...backupFile(), notes: ['note'] })).toThrow(
      new Error('note n° 1 : objet attendu'),
    )
  })

  it('rejects a card stored twice', () => {
    const file = backupFile()
    const cards = file.cards as unknown[]

    expect(() => parseBackup({ ...file, cards: [...cards, ...cards] })).toThrow(
      new Error('carte « kanji:言:meaning » en double'),
    )
  })

  it.each([
    [{ cardKey: 'word:0:jp_fr' }, '« cardKey » : clé de carte invalide « word:0:jp_fr »'],
    [{ sessionId: '' }, '« sessionId » : texte attendu'],
    [{ answeredAt: 'invalid' }, '« answeredAt » : date ISO attendue, trouvée « invalid »'],
    [{ path: 'L~' }, '« path » : L+, L-, Q+, Q- ou ? attendu, trouvé « L~ »'],
    [{ rating: 'Easy' }, '« rating » : Again, Hard ou Good attendu, trouvé « Easy »'],
    [{ typedAnswer: 3 }, '« typedAnswer » : texte attendu'],
    [{ studyDay: '2026-11-28' }, 'clé inattendue « studyDay »'],
    [{ id: 1 }, 'clé inattendue « id »'],
  ])('rejects a review with %o', (review, message) => {
    expect(() => parseBackup(backupFile({ review }))).toThrow(
      new Error(`révision n° 1 : ${message}`),
    )
  })

  it.each([
    [{ id: '' }, '« id » : texte attendu'],
    [{ type: 'review' }, '« type » : normal ou mostFailed attendu, trouvé « review »'],
    [{ startedAt: '2026-11-28' }, '« startedAt » : date ISO attendue, trouvée « 2026-11-28 »'],
    [{ endedAt: undefined }, '« endedAt » : date ISO attendue, trouvée « undefined »'],
    [{ score: undefined }, '« score » : note sur 20 attendue, trouvée « undefined »'],
    [{ score: 20.5 }, '« score » : note sur 20 attendue, trouvée « 20.5 »'],
    [{ score: -1 }, '« score » : note sur 20 attendue, trouvée « -1 »'],
    [{ score: '15' }, '« score » : note sur 20 attendue, trouvée « 15 »'],
    [{ elapsed: 3 }, 'clé inattendue « elapsed »'],
    // The questions of a session are never exported (D80).
    [{ questions: [] }, 'clé inattendue « questions »'],
  ])('rejects a session with %o', (session, message) => {
    expect(() => parseBackup(backupFile({ session }))).toThrow(
      new Error(`session n° 1 : ${message}`),
    )
  })

  it.each([
    [
      { cardKey: 'kanji:言語:meaning' },
      '« cardKey » : clé de carte invalide « kanji:言語:meaning »',
    ],
    [{ addedAt: '2026-11-30' }, '« addedAt » : date ISO attendue, trouvée « 2026-11-30 »'],
    [{ addedAt: undefined }, '« addedAt » : date ISO attendue, trouvée « undefined »'],
    [{ position: 1 }, 'clé inattendue « position »'],
  ])('rejects a study list entry with %o', (studyListEntry, message) => {
    expect(() => parseBackup(backupFile({ studyListEntry }))).toThrow(
      new Error(`carte de la liste n° 1 : ${message}`),
    )
  })

  it('rejects a card stored twice in the study list', () => {
    const file = backupFile()
    const [listed] = file.studyList as unknown[]

    expect(() => parseBackup({ ...file, studyList: [listed, listed] })).toThrow(
      new Error('carte de la liste « kanji:言:meaning » en double'),
    )
  })

  it('rejects a session stored twice', () => {
    const file = backupFile()
    const [session] = file.sessions as unknown[]

    expect(() => parseBackup({ ...file, sessions: [session, session] })).toThrow(
      new Error('session « session-1 » en double'),
    )
  })

  it.each([
    [{ cardKey: 'kanji:言' }, '« cardKey » : clé de carte invalide « kanji:言 »'],
    [{ text: ' ' }, '« text » : texte attendu'],
    [
      { text: 'a'.repeat(NOTE_MAX_LENGTH + 1) },
      `« text » : ${NOTE_MAX_LENGTH} caractères au plus, ${NOTE_MAX_LENGTH + 1} trouvés`,
    ],
  ])('rejects a note with %o', (note, message) => {
    expect(() => parseBackup(backupFile({ note }))).toThrow(new Error(`note n° 1 : ${message}`))
  })

  it(`accepts a personal note of ${NOTE_MAX_LENGTH} characters and a longer history`, () => {
    const personal = 'a'.repeat(NOTE_MAX_LENGTH)
    const history = `${HISTORY_NOTE_PREFIX}${'1:L+ '.repeat(NOTE_MAX_LENGTH)}`

    expect(parseBackup(backupFile({ note: { text: personal } })).notes[0]?.text).toBe(personal)
    expect(parseBackup(backupFile({ note: { text: history } })).notes[0]?.text).toBe(history)
  })

  it.each([
    [{ dailyNewKanji: 101 }, 'Kanji (nouveautés par jour) : nombre entier de 0 à 100 attendu'],
    [{ targetRetention: 0.9 }, 'Rétention cible : nombre entier de 70 à 97 % attendu'],
    [
      { maxSessionQuestions: undefined },
      'Taille maximale de session : nombre entier de 10 à 200 attendu',
    ],
    [
      { dailyNewFrJp: undefined },
      'Vocabulaire Fr - Jp (nouveautés par jour) : nombre entier de 0 à 100 attendu',
    ],
    [
      { dailyNewReading: undefined },
      'Lectures (nouveautés par jour) : nombre entier de 0 à 100 attendu',
    ],
    [{ dailyMaxReviews: undefined }, 'Révisions par jour : nombre entier de 100 à 500 attendu'],
    [{ theme: 'blue' }, 'Thème : system, light ou dark attendu'],
    [{ language: 'fr' }, 'clé inattendue « language »'],
  ])('rejects settings with %o', (settings, message) => {
    expect(() => parseBackup(backupFile({ settings }))).toThrow(
      new Error(`« settings » : ${message}`),
    )
  })
})
