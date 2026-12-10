import { expect, test, type Page } from '@playwright/test'

interface StoredReview {
  cardKey: string
  path: string
  typedAnswer?: string
}

function storedReviews(page: Page): Promise<StoredReview[]> {
  return page.evaluate(
    () =>
      new Promise<StoredReview[]>((resolve, reject) => {
        const open = indexedDB.open('tango')
        open.onerror = () => reject(open.error)
        open.onsuccess = () => {
          const request = open.result.transaction('reviews').objectStore('reviews').getAll()
          request.onerror = () => reject(request.error)
          request.onsuccess = () => resolve(request.result as StoredReview[])
        }
      }),
  )
}

function card(cardKey: string, due: string) {
  return {
    cardKey,
    state: 'review',
    due,
    stability: 10,
    difficulty: 5,
    scheduledDays: 10,
    learningSteps: 0,
    reps: 4,
    lapses: 0,
    lastReview: '2026-11-19T09:00:00.000Z',
    lastRating: 'Good',
  }
}

/**
 * 子供 (rank 224, "enfant"), known from Japanese to French, its fr_jp card due: no fr_jp card is
 * created in real use yet (#57). No new item, so that the session asks only that card.
 */
const BACKUP = {
  version: 4,
  exportedAt: '2026-11-29T20:00:00.000Z',
  cards: [
    card('word:224:jp_fr', '2026-12-10T09:00:00.000Z'),
    card('word:224:fr_jp', '2026-11-29T09:00:00.000Z'),
  ],
  reviews: [],
  notes: [],
  sessions: [],
  settings: { dailyNewKanji: 0, dailyNewWords: 0, maxSessionQuestions: 50, targetRetention: 90 },
}

async function startSession(page: Page): Promise<void> {
  await page.clock.install({ time: new Date(2026, 10, 30, 10, 0) })
  await page.goto('/')
  await page.getByRole('link', { name: 'Paramètres' }).click()
  await page.getByRole('link', { name: 'Sauvegarde' }).click()
  await page.getByLabel('Restaurer une sauvegarde').setInputFiles({
    name: 'tango-backup-2026-11-29.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(BACKUP)),
  })
  await expect(page.getByRole('status')).toContainText('Sauvegarde restaurée')
  await page.getByRole('link', { name: 'Tango, accueil' }).click()
  await page.getByRole('button', { name: 'Réviser (1)', exact: true }).click()
  await expect(page.getByText('1 / 1', { exact: true })).toBeVisible()
}

function answerField(page: Page) {
  return page.getByRole('textbox', { name: 'Traduction Jp (facultatif)' })
}

test('a due fr_jp card asks the word from its French meaning, never showing the Japanese', async ({
  page,
}) => {
  await startSession(page)

  await expect(page.getByRole('heading', { level: 2 }).first()).toHaveText('enfant')
  await expect(page.getByText('Question du français vers le japonais')).toBeAttached()
  await expect(page.getByText('nom', { exact: true })).toBeVisible()
  // 子 is "enfant" too: the question rules it out (D101).
  await expect(page.getByText('Autre mot que 子')).toBeVisible()
  await expect(page.getByRole('main')).not.toContainText('子供')
  await expect(page.getByRole('main')).not.toContainText('こども')
  await expect(answerField(page)).toHaveAttribute('lang', 'ja')
})

test('a typed reading is found right, then the correction shows the whole word', async ({
  page,
}) => {
  await startSession(page)
  await answerField(page).fill('こども')
  await page.getByRole('button', { name: 'Je sais' }).click()

  await expect(page.getByText('Bonne réponse !')).toBeVisible()
  await expect(page.getByRole('heading', { level: 2 }).first()).toHaveText('子供こども')
  await expect(page.getByText('Vocabulaire', { exact: true })).toBeVisible()
  // The ribbon in the colour of the facet asked, FR → JP (D125).
  await expect(page.getByText('Vocabulaire', { exact: true })).toHaveCSS(
    'background-color',
    'rgb(3, 105, 161)',
  )
  const detail = page.getByRole('definition')
  await expect(detail).toContainText(['Français → japonais', 'nom', 'こども', 'enfant'])
  await expect(page.getByRole('button', { name: 'Suivant' })).toBeVisible()
  expect(await storedReviews(page)).toEqual([
    expect.objectContaining({ cardKey: 'word:224:fr_jp', path: 'L+', typedAnswer: 'こども' }),
  ])
})

test('the katakana of a word read in hiragana is found right too', async ({ page }) => {
  await startSession(page)
  await answerField(page).fill('コドモ')
  await page.getByRole('button', { name: 'Je sais' }).click()

  await expect(page.getByText('Bonne réponse !')).toBeVisible()
  await expect(page.getByRole('button', { name: "J'avais juste" })).toBeHidden()
})

test('"Pas sûr" offers 4 Japanese words, the right one among them, never one of the same meaning', async ({
  page,
}) => {
  await startSession(page)
  await page.getByRole('button', { name: 'Pas sûr' }).click()

  const choices = page.locator('.choices button')
  await expect(choices).toHaveCount(4)
  for (const choice of await choices.all()) await expect(choice).toHaveAttribute('lang', 'ja')
  await expect(choices.filter({ hasText: /^子供$/u })).toHaveCount(1)
  await expect(choices.filter({ hasText: /^子$/u })).toHaveCount(0)

  await choices.filter({ hasText: /^子供$/u }).click()
  await expect(page.getByText('Bonne réponse !')).toBeVisible()
  await expect(page.getByRole('definition').last()).toHaveText('子供')
  expect(await storedReviews(page)).toEqual([
    expect.objectContaining({ cardKey: 'word:224:fr_jp', path: 'Q+' }),
  ])
})
