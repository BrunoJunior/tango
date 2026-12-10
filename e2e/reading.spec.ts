import { expect, test, type Page } from '@playwright/test'

/** A card well known, answered on 19 November, due on the given day. */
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

const DUE = '2026-11-29T09:00:00.000Z'
const LATER = '2026-12-20T09:00:00.000Z'

/** No new kanji, word or fr_jp item: the session asks only the given cards and new readings. */
function backup(cards: readonly object[]) {
  return {
    version: 7,
    exportedAt: '2026-11-29T20:00:00.000Z',
    cards,
    reviews: [],
    notes: [],
    sessions: [],
    settings: {
      dailyNewKanji: 0,
      dailyNewWords: 0,
      dailyNewFrJp: 0,
      dailyNewReading: 10,
      maxSessionQuestions: 50,
      targetRetention: 90,
      theme: 'system',
    },
  }
}

async function restore(page: Page, cards: readonly object[]): Promise<void> {
  await page.clock.install({ time: new Date(2026, 10, 30, 10, 0) })
  await page.goto('/#/backup')
  await page.getByLabel('Restaurer une sauvegarde').setInputFiles({
    name: 'tango-backup-2026-11-29.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(backup(cards))),
  })
  await expect(page.getByRole('status')).toContainText('Sauvegarde restaurée')
  await page.getByRole('link', { name: 'Tango, accueil' }).click()
}

/** 子供 (rank 224, « enfant »): its reading card due. */
async function startReading(page: Page): Promise<void> {
  await restore(page, [card('word:224:jp_fr', LATER), card('word:224:reading', DUE)])
  await page.getByRole('button', { name: 'Réviser (1)', exact: true }).click()
  await expect(page.getByText('1 / 1', { exact: true })).toBeVisible()
}

function answerField(page: Page) {
  return page.getByRole('textbox', { name: 'Lecture (facultatif)' })
}

function storedCardKeys(page: Page): Promise<string[]> {
  return page.evaluate(
    () =>
      new Promise<string[]>((resolve, reject) => {
        const open = indexedDB.open('tango')
        open.onerror = () => reject(open.error)
        open.onsuccess = () => {
          const request = open.result.transaction('cards').objectStore('cards').getAllKeys()
          request.onerror = () => reject(request.error)
          request.onsuccess = () => resolve(request.result as string[])
        }
      }),
  )
}

test('a word answered in jp_fr gets its reading as a new item on the next study day', async ({
  page,
}) => {
  await restore(page, [card('word:224:jp_fr', DUE)])
  await page.getByRole('button', { name: 'Réviser (1)', exact: true }).click()
  await expect(page.getByText('1 / 1', { exact: true })).toBeVisible()
  await expect(page.getByRole('heading', { level: 2 }).first()).toHaveText('子供')
  await page.getByRole('textbox', { name: 'Traduction Fr (facultatif)' }).fill('enfant')
  await page.getByRole('button', { name: 'Je sais' }).click()
  await page.getByRole('button', { name: 'Suivant' }).click()
  await expect(page.getByText('Session terminée.')).toBeVisible()

  // Same study day: one facet of a word per day (D116).
  await page.goto('/')
  await expect(page.getByRole('status')).toHaveText(/Rien à réviser/)

  await page.clock.setSystemTime(new Date(2026, 11, 1, 10, 0))
  await page.goto('/')
  await page.getByRole('button', { name: 'Réviser (1)', exact: true }).click()
  await expect(page.getByText('1 / 1', { exact: true })).toBeVisible()
  await expect(page.getByText('Lecture', { exact: true })).toBeVisible()
  // The ribbon of the question in the colour of the reading facet (D125).
  await expect(page.getByText('Vocabulaire', { exact: true })).toHaveCSS(
    'background-color',
    'rgb(29, 78, 216)',
  )
  await expect(page.getByRole('heading', { level: 2 }).first()).toHaveText('子供')
  await expect(page.getByText('nom', { exact: true })).toBeVisible()
  // Neither the reading nor, the word not being a homograph, the translation.
  await expect(page.getByRole('main')).not.toContainText('こども')
  await expect(page.getByRole('main')).not.toContainText('enfant')
  await expect(answerField(page)).toHaveAttribute('lang', 'ja')

  await answerField(page).fill('こども')
  await page.getByRole('button', { name: 'Je sais' }).click()
  await expect(page.getByText('Bonne réponse !')).toBeVisible()
  await expect(page.getByRole('heading', { level: 2 }).first()).toHaveText('子供こども')
  await expect(page.getByRole('definition').first()).toHaveText('Lecture')
  expect((await storedCardKeys(page)).sort()).toEqual(['word:224:jp_fr', 'word:224:reading'])
})

test('a typed reading in katakana is found right too', async ({ page }) => {
  await startReading(page)
  await answerField(page).fill('コドモ')
  await page.getByRole('button', { name: 'Je sais' }).click()

  await expect(page.getByText('Bonne réponse !')).toBeVisible()
  await expect(page.getByRole('button', { name: "J'avais juste" })).toBeHidden()
})

test('"Pas sûr" offers 4 distinct readings, the right one among them', async ({ page }) => {
  await startReading(page)
  await page.getByRole('button', { name: 'Pas sûr' }).click()

  const choices = page.locator('.choices button')
  await expect(choices).toHaveCount(4)
  const texts = await choices.allTextContents()
  expect(new Set(texts.map((text) => text.trim())).size).toBe(4)
  for (const choice of await choices.all()) {
    await expect(choice).toHaveAttribute('lang', 'ja')
    await expect(choice).toHaveText(/^\p{Script=Hiragana}+$/u)
  }

  await choices.filter({ hasText: /^こども$/u }).click()
  await expect(page.getByText('Bonne réponse !')).toBeVisible()
})

test('the reading question of a homograph shows its translation', async ({ page }) => {
  // 人 (rank 28) is ひと « personne », and にん, the counter (rank 402).
  await restore(page, [card('word:28:jp_fr', LATER), card('word:28:reading', DUE)])
  await page.getByRole('button', { name: 'Réviser (1)', exact: true }).click()
  await expect(page.getByText('1 / 1', { exact: true })).toBeVisible()

  await expect(page.getByRole('heading', { level: 2 }).first()).toHaveText('人')
  await expect(page.getByText('personne, être humain, gens')).toBeVisible()
  await expect(page.getByRole('main')).not.toContainText('ひと')
})
