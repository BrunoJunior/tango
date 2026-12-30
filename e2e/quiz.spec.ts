import { expect, test, type Page } from '@playwright/test'
import { studyDay } from '../src/domain/card/study-day.ts'

interface StoredReview {
  cardKey: string
  sessionId: string
  path: string
  rating: string
  typedAnswer?: string
}

interface StoredCard {
  cardKey: string
  due: Date
}

interface StoredSession {
  id: string
  type: string
  startedAt: Date
  endedAt?: Date
  score?: number
}

function storedRecords<T>(page: Page, storeName: 'cards' | 'reviews' | 'sessions'): Promise<T[]> {
  return page.evaluate(
    (name) =>
      new Promise<T[]>((resolve, reject) => {
        const open = indexedDB.open('tango')
        open.onerror = () => reject(open.error)
        open.onsuccess = () => {
          const request = open.result.transaction(name).objectStore(name).getAll()
          request.onerror = () => reject(request.error)
          request.onsuccess = () => resolve(request.result as T[])
        }
      }),
    storeName,
  )
}

const CARD_KEY = /^(?:kanji:.:meaning|word:\d+:jp_fr)$/u

/** Waits for the question at `position` of a fresh session: 20 new kanji and 10 new words. */
async function expectQuestion(page: Page, position: number, total = 30): Promise<void> {
  await expect(page.getByText(`${position} / ${total}`)).toBeVisible()
}

/**
 * Each draw keeps its position, and no new word comes before the new kanji (D138): the session is
 * the 20 new kanji in introduction order (言, 人, 良, 見, 来, …), the right choice first.
 */
async function onlyNewKanjiInOrder(page: Page): Promise<void> {
  await page.addInitScript(() => {
    Math.random = () => 0.999
  })
  await page.goto('/#/settings')
  await page.getByLabel('Vocabulaire Jp - Fr', { exact: true }).fill('0')
  await page.getByRole('button', { name: 'Enregistrer' }).click()
  await expect(page.getByRole('status')).toHaveText('Paramètres enregistrés.')
  await page.getByRole('link', { name: 'Tango, accueil' }).click()
}

test('each answer is saved with its path, rating and typed answer', async ({ page }) => {
  await page.goto('/')
  // Nothing answered yet: the size of the session is 20 new kanji and 10 new words (D87).
  await page.getByRole('button', { name: 'Réviser (30)', exact: true }).click()

  await expectQuestion(page, 1)
  await page.getByRole('button', { name: 'Je ne sais pas' }).click()
  await page.getByRole('button', { name: 'Suivant' }).click()

  await expectQuestion(page, 2)
  // Never a meaning: the answer is not found right, the learner assesses it (D100).
  await page.getByRole('textbox', { name: /\(facultatif\)$/u }).fill('pas une réponse')
  await page.getByRole('button', { name: 'Je sais' }).click()
  await expect(page.getByText('Ta réponse')).toBeVisible()
  await page.getByRole('button', { name: "J'avais juste" }).click()

  await expectQuestion(page, 3)
  await page.getByRole('button', { name: 'Je sais' }).click()
  await page.getByRole('button', { name: "J'avais faux" }).click()

  await expectQuestion(page, 4)

  const reviews = await storedRecords<StoredReview>(page, 'reviews')
  expect(reviews).toEqual([
    expect.objectContaining({
      cardKey: expect.stringMatching(CARD_KEY),
      path: '?',
      rating: 'Again',
    }),
    expect.objectContaining({
      cardKey: expect.stringMatching(CARD_KEY),
      path: 'L+',
      rating: 'Good',
      typedAnswer: 'pas une réponse',
    }),
    expect.objectContaining({
      cardKey: expect.stringMatching(CARD_KEY),
      path: 'L-',
      rating: 'Again',
    }),
  ])
  expect(reviews[0]).not.toHaveProperty('typedAnswer')
  expect(new Set(reviews.map((review) => review.cardKey)).size).toBe(3)
  expect(new Set(reviews.map((review) => review.sessionId)).size).toBe(1)
})

test('a new card shows the "Nouveau" ribbon on its question and its correction', async ({
  page,
}) => {
  const ribbon = page.getByText('Nouveau', { exact: true })
  await page.goto('/')
  await page.getByRole('button', { name: 'Réviser' }).click()
  await expectQuestion(page, 1)
  await expect(ribbon).toBeVisible()
  await page.getByRole('button', { name: 'Je ne sais pas' }).click()
  // The status is the one from before the answer.
  await expect(page.getByRole('button', { name: 'Suivant' })).toBeVisible()
  await expect(ribbon).toBeVisible()
})

test('a due card never shows the "Nouveau" ribbon', async ({ page }) => {
  const ribbon = page.getByText('Nouveau', { exact: true })
  await restoreThreeDueKanji(page)
  await page.getByRole('button', { name: 'Réviser' }).click()
  await expectQuestion(page, 1, 3)
  await expect(ribbon).toBeHidden()
  await page.getByRole('button', { name: 'Je ne sais pas' }).click()
  await expect(page.getByRole('button', { name: 'Suivant' })).toBeVisible()
  await expect(ribbon).toBeHidden()
})

test('a typed answer found right is saved as L+ without self-assessment, else assessed', async ({
  page,
}) => {
  await onlyNewKanjiInOrder(page)
  await page.getByRole('button', { name: 'Réviser' }).click()
  const answer = page.getByRole('textbox', { name: /\(facultatif\)$/u })
  const verdict = page.getByText('Bonne réponse !')
  const right = page.getByRole('button', { name: "J'avais juste" })

  await expectQuestion(page, 1, 20)
  await answer.fill('  DIRE ')
  await page.getByRole('button', { name: 'Je sais' }).click()
  await expect(verdict).toBeVisible()
  await expect(page.getByText('Ta réponse')).toBeVisible()
  await expect(right).toBeHidden()
  await page.getByRole('button', { name: 'Suivant' }).click()

  await expectQuestion(page, 2, 20)
  await answer.fill('etre Humain')
  await page.getByRole('button', { name: 'Je sais' }).click()
  await expect(verdict).toBeVisible()
  await page.getByRole('button', { name: 'Suivant' }).click()

  await expectQuestion(page, 3, 20)
  await answer.fill('gentil')
  await page.getByRole('button', { name: 'Je sais' }).click()
  await expect(page.getByText('gentil', { exact: true })).toBeVisible()
  await expect(verdict).toBeHidden()
  await right.click()

  await expectQuestion(page, 4, 20)
  await answer.fill('voir, regarder')
  await page.getByRole('button', { name: 'Je sais' }).click()
  await expect(verdict).toBeVisible()
  await page.getByRole('button', { name: 'Suivant' }).click()

  await expectQuestion(page, 5, 20)
  await answer.fill('lune')
  await page.getByRole('button', { name: 'Je sais' }).click()
  await page.getByRole('button', { name: "J'avais faux" }).click()

  // Nothing typed: the learner assesses, as before.
  await expectQuestion(page, 6, 20)
  await page.getByRole('button', { name: 'Je sais' }).click()
  await expect(verdict).toBeHidden()
  await right.click()
  await expectQuestion(page, 7, 20)

  const reviews = await storedRecords<StoredReview>(page, 'reviews')
  expect(reviews.map(({ cardKey, path, typedAnswer }) => ({ cardKey, path, typedAnswer }))).toEqual(
    [
      { cardKey: 'kanji:言:meaning', path: 'L+', typedAnswer: 'DIRE' },
      { cardKey: 'kanji:人:meaning', path: 'L+', typedAnswer: 'etre Humain' },
      { cardKey: 'kanji:良:meaning', path: 'L+', typedAnswer: 'gentil' },
      { cardKey: 'kanji:見:meaning', path: 'L+', typedAnswer: 'voir, regarder' },
      { cardKey: 'kanji:来:meaning', path: 'L-', typedAnswer: 'lune' },
      { cardKey: expect.stringMatching(CARD_KEY), path: 'L+', typedAnswer: undefined },
    ],
  )
})

test('Enter validates a typed answer, never a blank one nor an input method conversion', async ({
  page,
}) => {
  await onlyNewKanjiInOrder(page)
  await page.getByRole('button', { name: 'Réviser' }).click()
  const answer = page.getByRole('textbox', { name: /\(facultatif\)$/u })
  await expectQuestion(page, 1, 20)
  await expect(answer).toHaveAttribute('enterkeyhint', 'done')
  // Past the tap guard (D43), which also holds Enter back.
  await expect(page.getByRole('main')).not.toContainClass('settling')

  // Each step would remove the field if it validated: the next one would then fail.
  await answer.press('Enter')
  await answer.fill('dire')
  await answer.dispatchEvent('keydown', { key: 'Enter', isComposing: true })
  await expect(answer).toHaveValue('dire')
  await answer.press('Enter')
  await expect(page.getByText('Bonne réponse !')).toBeVisible()

  const reviews = await storedRecords<StoredReview>(page, 'reviews')
  expect(reviews).toEqual([
    expect.objectContaining({ cardKey: 'kanji:言:meaning', path: 'L+', typedAnswer: 'dire' }),
  ])
})

test('"Je sais" on an answer in the wrong script tells what is expected, saving nothing', async ({
  page,
}) => {
  await onlyNewKanjiInOrder(page)
  await page.getByRole('button', { name: 'Réviser' }).click()
  const answer = page.getByRole('textbox', { name: /\(facultatif\)$/u })
  const message = page.getByRole('alert')
  await expectQuestion(page, 1, 20)
  await expect(page.getByRole('main')).not.toContainClass('settling')

  await answer.fill('いう')
  await page.getByRole('button', { name: 'Je sais' }).click()
  await expect(message).toHaveText('Sens en français attendu')
  await expect(answer).toBeFocused()
  await expect(answer).toHaveAccessibleDescription('Sens en français attendu')

  // Typing removes the message; Enter brings it back on the same refused answer.
  await answer.fill('いうう')
  await expect(message).toBeHidden()
  await answer.press('Enter')
  await expect(message).toHaveText('Sens en français attendu')

  await answer.fill('dire')
  await answer.press('Enter')
  await expect(page.getByText('Bonne réponse !')).toBeVisible()

  const reviews = await storedRecords<StoredReview>(page, 'reviews')
  expect(reviews).toEqual([
    expect.objectContaining({ cardKey: 'kanji:言:meaning', path: 'L+', typedAnswer: 'dire' }),
  ])
})

test('"Pas sûr" offers 4 choices before the answer and saves the outcome as Q+ or Q-', async ({
  page,
}) => {
  await onlyNewKanjiInOrder(page)
  await page.getByRole('button', { name: 'Réviser' }).click()
  const choices = page.locator('.choices').getByRole('button')

  await expectQuestion(page, 1, 20)
  await page.getByRole('textbox', { name: /\(facultatif\)$/u }).fill('parler')
  await page.getByRole('button', { name: 'Pas sûr' }).click()
  await expect(choices).toHaveCount(4)
  await expect(page.getByRole('textbox')).toBeHidden()
  await expect(page.getByText('Traits')).toBeHidden()
  await expect(page.getByRole('button', { name: 'Je ne sais pas' })).toBeHidden()
  await choices.getByText('dire', { exact: true }).click()
  await expect(page.getByText('Bonne réponse !')).toBeVisible()
  await expect(page.getByText('Ton choix')).toBeVisible()
  await expect(page.getByText('Traits')).toBeVisible()
  await page.getByRole('button', { name: 'Suivant' }).click()

  await expectQuestion(page, 2, 20)
  await page.getByRole('button', { name: 'Pas sûr' }).click()
  await choices.nth(1).click()
  await expect(page.getByText('Mauvaise réponse.')).toBeVisible()

  const reviews = await storedRecords<StoredReview>(page, 'reviews')
  expect(reviews).toEqual([
    expect.objectContaining({
      cardKey: 'kanji:言:meaning',
      path: 'Q+',
      rating: 'Hard',
      typedAnswer: 'parler',
    }),
    expect.objectContaining({ cardKey: 'kanji:人:meaning', path: 'Q-', rating: 'Again' }),
  ])
})

test('an answered question gets a card due on a later study day', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Réviser' }).click()

  await expectQuestion(page, 1)
  await page.getByRole('button', { name: 'Je sais' }).click()
  await page.getByRole('button', { name: "J'avais juste" }).click()
  await expectQuestion(page, 2)

  const cards = await storedRecords<StoredCard>(page, 'cards')
  expect(cards).toEqual([expect.objectContaining({ cardKey: expect.stringMatching(CARD_KEY) })])
  const today = studyDay(new Date())
  expect(cards.map((card) => studyDay(card.due) > today)).toEqual([true])
})

test('an abandoned session leaves its new items deducted from the daily quotas', async ({
  page,
}) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Réviser' }).click()

  await expectQuestion(page, 1)
  await page.getByRole('button', { name: 'Je ne sais pas' }).click()
  await page.getByRole('button', { name: 'Suivant' }).click()
  await expectQuestion(page, 2)
  await page.getByRole('button', { name: 'Je ne sais pas' }).click()
  await expect(page.getByRole('button', { name: 'Suivant' })).toBeVisible()

  // The next question left the reference data, as after a correction of the data: the session
  // cannot be rebuilt, so it is abandoned (D79).
  await page.evaluate(
    () =>
      new Promise<void>((resolve, reject) => {
        const open = indexedDB.open('tango')
        open.onerror = () => reject(open.error)
        open.onsuccess = () => {
          const store = open.result.transaction('sessions', 'readwrite').objectStore('sessions')
          const cursor = store.openCursor()
          cursor.onerror = () => reject(cursor.error)
          cursor.onsuccess = () => {
            const session = cursor.result?.value as { questions: { cardKey: string }[] }
            const next = session.questions[2]
            if (next) next.cardKey = 'word:99999:jp_fr'
            store.put(session).onsuccess = () => resolve()
          }
        }
      }),
  )
  await page.reload()
  await page.getByRole('button', { name: 'Reprendre la session (3 / 30)' }).click()

  // Starting again must not hand out fresh quotas: 2 of the 30 new items of the day are used.
  await page.getByRole('button', { name: 'Réviser' }).click()
  await expectQuestion(page, 1, 28)
  const [firstReview] = await storedRecords<StoredReview>(page, 'reviews')
  const sessions = await storedRecords<StoredSession & { questions?: unknown }>(page, 'sessions')
  const abandoned = sessions.find((session) => session.id === firstReview?.sessionId)
  expect(abandoned).toBeDefined()
  expect(abandoned).not.toHaveProperty('questions')
  expect(abandoned).not.toHaveProperty('endedAt')
})

test('a failed question comes back as a due review on the next study day', async ({ page }) => {
  await page.clock.install({ time: new Date(2026, 10, 29, 10, 0) })
  await page.goto('/')
  await page.getByRole('button', { name: 'Réviser' }).click()
  await page.getByRole('button', { name: 'Je ne sais pas' }).click()
  await expect(page.getByRole('button', { name: 'Suivant' })).toBeVisible()

  await page.clock.setSystemTime(new Date(2026, 10, 30, 10, 0))
  await page.reload()
  await page.getByRole('button', { name: 'Réviser' }).click()
  // Fresh daily quotas of 20 new kanji and 10 new words, plus the failed item, due again.
  await expectQuestion(page, 1, 31)
})

test('once the daily quotas are used up and nothing is due, no empty session starts', async ({
  page,
}) => {
  // 30 answers, each waiting out the 350 ms tap guard (D43): close to the 30 s default timeout.
  test.slow()
  await page.goto('/')
  await page.getByRole('button', { name: 'Réviser' }).click()
  for (let position = 1; position <= 30; position++) {
    await expectQuestion(page, position)
    await page.getByRole('button', { name: 'Je ne sais pas' }).click()
    await page.getByRole('button', { name: 'Suivant' }).click()
  }
  await expect(page.getByText('Session terminée.')).toBeVisible()
  await expect(page.getByText('Note : 0 / 20')).toBeVisible()

  await page.getByRole('button', { name: 'Retour à l’accueil' }).click()
  // The Réviser tile says so and starts nothing: no button (D128).
  await expect(page.getByRole('status')).toHaveText('Rien à réviser aujourd’hui, reviens demain !')
  await expect(page.getByRole('button', { name: /^Réviser/ })).toHaveCount(0)
  // No question left on screen: home's only headings are its own, hidden (D145), and its tiles'
  // (D109, D111, D128, D131, D137).
  await expect(page.getByRole('heading', { level: 2 })).toHaveText([
    'Accueil',
    'Nouvelles cartes du jour',
    'Ma liste',
    'Sauvegarde à faire',
    'Dernière note',
    'Moyenne',
  ])
  // Only the finished session is stored: the empty one never started (D75).
  expect(await storedRecords<StoredSession>(page, 'sessions')).toEqual([
    expect.objectContaining({ score: 0 }),
  ])
})

test('the correction of a particle shows its note', async ({ page }) => {
  // の (rank 1), failed on November 28, is due on December 1: asked first, before the new items.
  await page.clock.install({ time: new Date(2026, 11, 1, 10, 0) })
  // Each draw keeps its position: the session stays in priority order (D50).
  await page.addInitScript(() => {
    Math.random = () => 0.999
  })
  await page.goto('/')
  await page.getByRole('link', { name: 'Paramètres' }).click()
  await page.getByRole('link', { name: 'Sauvegarde' }).click()
  await page.getByLabel('Restaurer une sauvegarde').setInputFiles({
    name: 'tango.json',
    mimeType: 'application/json',
    buffer: Buffer.from(
      JSON.stringify({
        version: 2,
        exportedAt: '2026-11-30T20:00:00.000Z',
        cards: [
          {
            cardKey: 'word:1:jp_fr',
            state: 'review',
            due: '2026-12-01T08:00:00.000Z',
            stability: 0.4,
            difficulty: 7,
            scheduledDays: 3,
            learningSteps: 0,
            reps: 1,
            lapses: 0,
            lastReview: '2026-11-28T18:00:00.000Z',
            lastRating: 'Again',
          },
        ],
        reviews: [],
        notes: [],
      }),
    ),
  })
  await expect(page.getByRole('status')).toHaveText(/^Sauvegarde restaurée/u)
  await page.getByRole('link', { name: 'Tango, accueil' }).click()
  await page.getByRole('button', { name: 'Réviser' }).click()

  await expectQuestion(page, 1, 31)
  await expect(page.getByRole('heading', { level: 2 }).first()).toHaveText('の')
  await page.getByRole('button', { name: 'Je ne sais pas' }).click()
  const note = page.locator('.particle-note')
  await expect(note.getByRole('heading', { name: 'Rôle de la particule' })).toBeVisible()
  await expect(note).toContainText('Relie deux noms')
  await expect(note).toContainText('この傘は母のです。')
  await expect(note).toContainText('Ce parapluie est à ma mère.')
})

test('the correction of a kanji shows its seen words and readable kun readings', async ({
  page,
}) => {
  // 言 is due on December 1: asked first, before the new items. 言う (rank 25), last failed, and
  // 言葉 (rank 300) have been seen and are not due.
  await page.clock.install({ time: new Date(2026, 11, 1, 10, 0) })
  // Each draw keeps its position: the session stays in priority order (D50).
  await page.addInitScript(() => {
    Math.random = () => 0.999
  })
  const card = (cardKey: string, due: string, lastRating = 'Good') => ({
    cardKey,
    state: 'review',
    due,
    stability: 3,
    difficulty: 5,
    scheduledDays: 10,
    learningSteps: 0,
    reps: 3,
    lapses: 0,
    lastReview: '2026-11-25T09:00:00.000Z',
    lastRating,
  })
  await page.goto('/')
  await page.getByRole('link', { name: 'Paramètres' }).click()
  await page.getByRole('link', { name: 'Sauvegarde' }).click()
  await page.getByLabel('Restaurer une sauvegarde').setInputFiles({
    name: 'tango.json',
    mimeType: 'application/json',
    buffer: Buffer.from(
      JSON.stringify({
        version: 2,
        exportedAt: '2026-11-30T20:00:00.000Z',
        cards: [
          card('kanji:言:meaning', '2026-12-01T08:00:00.000Z'),
          card('word:25:jp_fr', '2026-12-05T08:00:00.000Z', 'Again'),
          card('word:300:jp_fr', '2026-12-05T08:00:00.000Z'),
        ],
        reviews: [],
        notes: [],
      }),
    ),
  })
  await expect(page.getByRole('status')).toHaveText(/^Sauvegarde restaurée/u)
  await page.getByRole('link', { name: 'Tango, accueil' }).click()
  await page.getByRole('button', { name: 'Réviser' }).click()

  // 1 due, 20 new kanji, 10 new words, and the new readings of 言う and 言葉 (D117).
  await expectQuestion(page, 1, 33)
  await expect(page.getByRole('heading', { level: 2 }).first()).toHaveText('言')
  await page.getByRole('button', { name: 'Je ne sais pas' }).click()
  await expect(page.getByText('い（う）、こと')).toBeVisible()
  await expect(page.getByText('Mots vus')).toBeVisible()
  await expect(page.locator('.seen-words')).toHaveText('言いう、言葉ことば')
})

test('long kun readings wrap inside the correction on a phone, even before 〜', async ({
  page,
}) => {
  // 付 is due on December 1, asked first; its kun readings chain « 、〜 », where Japanese line
  // breaking forbids a break before 〜.
  await page.setViewportSize({ width: 320, height: 640 })
  await page.clock.install({ time: new Date(2026, 11, 1, 10, 0) })
  await page.addInitScript(() => {
    Math.random = () => 0.999
  })
  await page.goto('/')
  await page.getByRole('link', { name: 'Paramètres' }).click()
  await page.getByRole('link', { name: 'Sauvegarde' }).click()
  await page.getByLabel('Restaurer une sauvegarde').setInputFiles({
    name: 'tango.json',
    mimeType: 'application/json',
    buffer: Buffer.from(
      JSON.stringify({
        version: 2,
        exportedAt: '2026-11-30T20:00:00.000Z',
        cards: [
          {
            cardKey: 'kanji:付:meaning',
            state: 'review',
            due: '2026-12-01T08:00:00.000Z',
            stability: 3,
            difficulty: 5,
            scheduledDays: 10,
            learningSteps: 0,
            reps: 3,
            lapses: 0,
            lastReview: '2026-11-25T09:00:00.000Z',
            lastRating: 'Good',
          },
        ],
        reviews: [],
        notes: [],
      }),
    ),
  })
  await expect(page.getByRole('status')).toHaveText(/^Sauvegarde restaurée/u)
  await page.getByRole('link', { name: 'Tango, accueil' }).click()
  await page.getByRole('button', { name: /^Réviser/u }).click()
  await expect(page.getByRole('heading', { level: 2 }).first()).toHaveText('付')
  await page.getByRole('button', { name: 'Je ne sais pas' }).click()

  await expect(page.getByText('〜つ（ける）', { exact: false })).toBeVisible()
  // Neither the page nor any line of the correction runs past its column.
  const overflows = await page.evaluate(() =>
    [document.documentElement, ...document.querySelectorAll('dd')].map(
      (element) => element.scrollWidth - element.clientWidth,
    ),
  )
  expect(overflows.every((overflow) => overflow === 0)).toBe(true)
})

/**
 * Restores a backup on December 1, 10:00, whose daily quotas are used up by 20 kanji and 10 words
 * answered for the first time this morning: a session holds only the 3 due kanji. Each random draw
 * keeps its position: the session stays in priority order (D50), 言 then 人 then 大, and the right
 * choice comes first. The backup holds the given sessions. Ends on home.
 */
async function restoreThreeDueKanji(page: Page, sessions: readonly object[] = []): Promise<void> {
  await page.clock.install({ time: new Date(2026, 11, 1, 10, 0) })
  await page.addInitScript(() => {
    Math.random = () => 0.999
  })
  const later = new Date(2026, 11, 5, 8, 0)
  const answeredToday = [
    ...[...'一二三四五六七八九十日月火水木金土山川田'].map((kanji) => `kanji:${kanji}:meaning`),
    ...Array.from({ length: 10 }, (_, index) => `word:${index + 1}:jp_fr`),
  ].map((cardKey) => storedCard(cardKey, later, THIS_MORNING))
  const yesterday = new Date(2026, 10, 28, 9, 0)
  const due = [...'言人大'].map((kanji, index) =>
    storedCard(`kanji:${kanji}:meaning`, new Date(2026, 11, 1, 7, index), yesterday),
  )
  await restoreCards(page, [...due, ...answeredToday], sessions)
}

// The study day of the restored cards: 2026-12-01.
const THIS_MORNING = new Date(2026, 11, 1, 8, 0)

/** A card as a backup file holds it, answered once at `lastReview`. */
function storedCard(cardKey: string, due: Date, lastReview: Date) {
  return {
    cardKey,
    state: 'review',
    due: due.toISOString(),
    stability: 3,
    difficulty: 5,
    scheduledDays: 3,
    learningSteps: 0,
    reps: 1,
    lapses: 0,
    lastReview: lastReview.toISOString(),
    lastRating: 'Good',
  }
}

/** Restores a backup holding only `cards` and `sessions`, from the Sauvegarde screen. Ends on home. */
async function restoreCards(
  page: Page,
  cards: readonly object[],
  sessions: readonly object[] = [],
): Promise<void> {
  await page.goto('/')
  await page.getByRole('link', { name: 'Paramètres' }).click()
  await page.getByRole('link', { name: 'Sauvegarde' }).click()
  await page.getByLabel('Restaurer une sauvegarde').setInputFiles({
    name: 'tango.json',
    mimeType: 'application/json',
    buffer: Buffer.from(
      JSON.stringify({
        version: 3,
        exportedAt: THIS_MORNING.toISOString(),
        cards,
        reviews: [],
        notes: [],
        sessions,
      }),
    ),
  })
  await expect(page.getByRole('status')).toHaveText(/^Sauvegarde restaurée/u)
  await page.getByRole('link', { name: 'Tango, accueil' }).click()
}

/** Answers 言 right by free recall, then 人 right after "Pas sûr": L+ then Q+. */
async function answerTwoOfThree(page: Page): Promise<void> {
  await expectQuestion(page, 1, 3)
  await page.getByRole('button', { name: 'Je sais' }).click()
  await page.getByRole('button', { name: "J'avais juste" }).click()
  await expectQuestion(page, 2, 3)
  await page.getByRole('button', { name: 'Pas sûr' }).click()
  await page.locator('.choices').getByRole('button').first().click()
  await expect(page.getByText('Bonne réponse !')).toBeVisible()
}

test('a finished session shows its score out of 20 and is stored with it', async ({ page }) => {
  const now = new Date(2026, 11, 1, 10, 0)
  await restoreThreeDueKanji(page)
  await page.getByRole('button', { name: 'Réviser' }).click()

  await answerTwoOfThree(page)
  await page.getByRole('button', { name: 'Suivant' }).click()
  await expectQuestion(page, 3, 3)
  await page.getByRole('button', { name: 'Je sais' }).click()
  await page.getByRole('button', { name: "J'avais juste" }).click()

  // (2 L+ + 0.5 × 1 Q+) / 3 × 20 = 16.67, shown with one decimal.
  await expect(page.getByText('Session terminée.')).toBeVisible()
  await expect(page.getByText('Note : 16,7 / 20')).toBeVisible()
  const reviews = await storedRecords<StoredReview>(page, 'reviews')
  expect(reviews.map((review) => review.path)).toEqual(['L+', 'Q+', 'L+'])
  const [session, ...others] = await storedRecords<StoredSession>(page, 'sessions')
  expect(others).toEqual([])
  expect(session).toEqual({
    id: reviews[0]?.sessionId,
    type: 'normal',
    startedAt: expect.any(Date),
    endedAt: expect.any(Date),
    score: 50 / 3,
  })
  expect(session?.startedAt.getTime()).toBeGreaterThanOrEqual(now.getTime())
  expect(session?.endedAt?.getTime()).toBeGreaterThanOrEqual(session?.startedAt.getTime() ?? 0)

  // One history.back(), even on a double tap: the session entry is gone, back from home leaves (D82).
  await page.getByRole('button', { name: 'Retour à l’accueil' }).dblclick()
  await expect(page.getByText('Réviser', { exact: true })).toBeVisible()
  await page.goBack()
  expect(page.url()).toBe('about:blank')
})

test('an interrupted session resumes at its next question and is scored on every answer', async ({
  page,
}) => {
  await restoreThreeDueKanji(page)
  await page.getByRole('button', { name: 'Réviser' }).click()
  await answerTwoOfThree(page)

  await page.reload()
  await page.getByRole('button', { name: 'Reprendre la session (3 / 3)' }).click()

  await expectQuestion(page, 3, 3)
  await expect(page.getByRole('heading', { level: 2 }).first()).toHaveText('大')
  await page.getByRole('button', { name: 'Je sais' }).click()
  await page.getByRole('button', { name: "J'avais juste" }).click()

  // The answers given before the reload count: (2 L+ + 0.5 × 1 Q+) / 3 × 20 = 16.67.
  await expect(page.getByText('Note : 16,7 / 20')).toBeVisible()
  const reviews = await storedRecords<StoredReview>(page, 'reviews')
  expect(reviews.map((review) => review.cardKey)).toEqual([
    'kanji:言:meaning',
    'kanji:人:meaning',
    'kanji:大:meaning',
  ])
  expect(await storedRecords<StoredSession>(page, 'sessions')).toEqual([
    expect.objectContaining({ id: reviews[0]?.sessionId, score: 50 / 3 }),
  ])
  await page.getByRole('button', { name: 'Retour à l’accueil' }).click()
  await expect(page.getByText('Réviser', { exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: /^Reprendre/u })).toBeHidden()
})

test('back while the last answer is saved still finishes the session, without an error', async ({
  page,
}) => {
  await restoreThreeDueKanji(page)
  await page.getByRole('button', { name: 'Réviser' }).click()
  await answerTwoOfThree(page)
  await page.getByRole('button', { name: 'Suivant' }).click()
  await expectQuestion(page, 3, 3)
  await page.getByRole('button', { name: 'Je sais' }).click()
  const lastAnswer = page.getByRole('button', { name: "J'avais juste" })
  await expect(lastAnswer).toBeEnabled()
  // Same task: Android back lands while the answer is being saved, before the session ends (D82).
  await lastAnswer.evaluate((button: HTMLElement) => {
    button.click()
    history.back()
  })

  await expect(page.getByText('Réviser', { exact: true })).toBeVisible()
  await expect(page.getByRole('alert')).toBeHidden()
  expect(await storedRecords<StoredSession>(page, 'sessions')).toEqual([
    expect.objectContaining({ score: 50 / 3 }),
  ])
})

test('a session interrupted on a previous study day is not offered', async ({ page }) => {
  await page.clock.install({ time: new Date(2026, 11, 1, 22, 0) })
  await page.goto('/')
  await page.getByRole('button', { name: 'Réviser' }).click()
  await expectQuestion(page, 1)
  await page.getByRole('button', { name: 'Je ne sais pas' }).click()
  await expect(page.getByRole('button', { name: 'Suivant' })).toBeVisible()
  const resume = page.getByRole('button', { name: 'Reprendre la session (2 / 30)' })

  // Still the same study day until 4 a.m.
  await page.clock.setSystemTime(new Date(2026, 11, 2, 3, 59))
  await page.reload()
  await expect(resume).toBeVisible()

  // Home left open past 4 a.m.: the session is no longer resumed.
  await page.clock.setSystemTime(new Date(2026, 11, 2, 4, 0))
  await resume.click()
  await expect(page.getByText('Réviser', { exact: true })).toBeVisible()

  await page.reload()
  // Réviser shows only once the latest session is read: no resume is offered.
  await expect(page.getByText('Réviser', { exact: true })).toBeVisible()
  await expect(resume).toBeHidden()
  // It stays interrupted.
  expect(await storedRecords<StoredSession>(page, 'sessions')).toEqual([
    expect.not.objectContaining({ endedAt: expect.anything() }),
  ])
})

test('the home button tells the size of the session, refreshed on each return home', async ({
  page,
}) => {
  await restoreThreeDueKanji(page)
  // The quotas are used up this morning: only the 3 due kanji.
  const review = page.getByRole('button', { name: 'Réviser (3)', exact: true })
  await review.click()
  await answerTwoOfThree(page)
  await page.getByRole('button', { name: 'Suivant' }).click()
  await page.getByRole('button', { name: 'Je ne sais pas' }).click()
  await page.getByRole('button', { name: 'Suivant' }).click()
  await expect(page.getByText('Session terminée.')).toBeVisible()
  const cards = await storedRecords<StoredCard>(page, 'cards')
  const reviews = await storedRecords<StoredReview>(page, 'reviews')
  await page.getByRole('button', { name: 'Retour à l’accueil' }).click()

  // Nothing left today: told before any tap, by a tile that starts nothing (D51, D87, D128).
  await expect(page.getByRole('status')).toHaveText(/Rien à réviser/)
  await expect(page.getByRole('button', { name: /^Réviser/ })).toHaveCount(0)
  // Counting stores nothing: the same cards and reviews, and only the finished session.
  expect(await storedRecords<StoredCard>(page, 'cards')).toEqual(cards)
  expect(await storedRecords<StoredReview>(page, 'reviews')).toEqual(reviews)
  expect(await storedRecords<StoredSession>(page, 'sessions')).toHaveLength(1)
})

test('the home button is counted again when the app comes back to the foreground', async ({
  page,
}) => {
  await restoreThreeDueKanji(page)
  await expect(page.getByRole('button', { name: 'Réviser (3)', exact: true })).toBeVisible()

  // The app left in the background past 4 a.m.: fresh daily quotas.
  await page.clock.setSystemTime(new Date(2026, 11, 2, 10, 0))
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))

  await expect(page.getByRole('button', { name: /^Réviser \(\d{2}/u })).toBeEnabled()
  await expect(page.getByRole('button', { name: 'Réviser (3)', exact: true })).toBeHidden()
})

test('the home button tells what is on offer when the cap cuts the session', async ({ page }) => {
  await page.clock.install({ time: new Date(2026, 11, 1, 10, 0) })
  const yesterday = new Date(2026, 10, 28, 9, 0)
  const due = Array.from({ length: 60 }, (_, index) =>
    storedCard(`word:${index + 1}:jp_fr`, new Date(2026, 11, 1, 7, 0), yesterday),
  )
  // The word quota is used up this morning; the 20 new kanji of the day are left.
  const answeredToday = Array.from({ length: 10 }, (_, index) =>
    storedCard(`word:${index + 61}:jp_fr`, new Date(2026, 11, 5, 8, 0), THIS_MORNING),
  )
  await restoreCards(page, [...due, ...answeredToday])

  // 60 due words and 20 new kanji: 80 on offer, 50 questions.
  await page.getByRole('button', { name: 'Réviser (50 / 80)', exact: true }).click()
  await expectQuestion(page, 1, 50)
})

test('the last score tile shows the latest scores, on home and Stats, and opens their table', async ({
  page,
}) => {
  // No finished session yet: no score tile (D109). Checked on Stats, which shows its statistics
  // all at once: on home, nothing tells that the scores were read.
  await page.goto('/#/stats')
  await expect(page.getByRole('heading', { name: 'Complétion JLPT' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Dernière note' })).toBeHidden()
  await page.goto('/#/scores')
  await expect(page.getByText('Aucune session terminée pour l’instant.')).toBeVisible()

  await restoreThreeDueKanji(page, [
    {
      id: 'earlier',
      type: 'normal',
      startedAt: new Date(2026, 10, 30, 9, 0).toISOString(),
      endedAt: new Date(2026, 10, 30, 9, 10).toISOString(),
      score: 7.5,
    },
    // Interrupted on a previous study day: not resumable, and without a score.
    { id: 'interrupted', type: 'normal', startedAt: new Date(2026, 10, 30, 18, 0).toISOString() },
  ])
  // The whole tile is a link, named by the last score; the chart is hidden from screen readers.
  const tile = page.getByRole('link', { name: /^Dernière note/u })
  await expect(tile).toHaveAccessibleName(
    /^Dernière note\s*7,5 \/ 20\s*Session terminée le lun\. 30 nov\.$/u,
  )

  await page.getByRole('button', { name: 'Réviser' }).click()
  await answerTwoOfThree(page)
  await page.getByRole('button', { name: 'Suivant' }).click()
  await expectQuestion(page, 3, 3)
  await page.getByRole('button', { name: 'Je sais' }).click()
  await page.getByRole('button', { name: "J'avais juste" }).click()
  await expect(page.getByText('Note : 16,7 / 20')).toBeVisible()
  await page.getByRole('button', { name: 'Retour à l’accueil' }).click()

  // Read again on the way back: the session just finished is the last one.
  await expect(tile).toHaveAccessibleName(
    /^Dernière note\s*16,7 \/ 20\s*Session terminée le mar\. 1 déc\.$/u,
  )
  // Seven places, the two bars in the last ones; no table in the tile.
  await expect(tile.locator('svg[viewBox="0 0 2 100"] rect')).toHaveCount(2)
  // Reference lines, valued at the left of the drawing (D112).
  await expect(tile.locator(':has(+ svg) > span')).toHaveText(['20', '15', '10', '5'])
  await expect(tile.getByText('Voir les valeurs')).toHaveCount(0)

  const rows = page.getByRole('row')
  const expectScoresScreen = () =>
    expect(rows).toHaveText([
      /^Session\s*Note$/u,
      /^lun\. 30 nov\., 09:10\s*7,5 \/ 20$/u,
      /^mar\. 1 déc\., 10:\d\d\s*16,7 \/ 20$/u,
    ])
  await tile.click()
  await expect(page.getByRole('heading', { name: 'Dernières notes', level: 2 })).toBeVisible()
  await expectScoresScreen()
  // A sub-screen right above home: back leads home (D82).
  await page.goBack()
  await expect(page.getByText('Réviser', { exact: true })).toBeVisible()

  // The same tile on Stats, under its h3; its sub-screen stacks once above Stats (D98).
  await page.getByRole('link', { name: 'Statistiques' }).click()
  await expect(page.getByRole('heading', { name: 'Dernière note', level: 3 })).toBeVisible()
  await tile.click()
  await expectScoresScreen()
  await page.goBack()
  await expect(page.getByRole('heading', { name: 'Statistiques', level: 2 })).toBeVisible()
  await page.goBack()
  await expect(page.getByText('Réviser', { exact: true })).toBeVisible()
})
