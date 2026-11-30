import { readFileSync } from 'node:fs'
import { expect, test, type Page } from '@playwright/test'

const FIXTURE = 'e2e/fixtures/backup.json'
const RESTORED = 'Sauvegarde restaurée : 1 carte, 2 révisions et 1 note.'

type StoredRecord = Record<string, unknown>

/** Stored cards and reviews; a Date shows as "Date <ISO>", so a date stored as text stands out. */
function storedUserData(page: Page): Promise<{ cards: StoredRecord[]; reviews: StoredRecord[] }> {
  return page.evaluate(
    () =>
      new Promise((resolve, reject) => {
        const open = indexedDB.open('tango')
        open.onerror = () => reject(open.error)
        open.onsuccess = () => {
          const database = open.result
          const transaction = database.transaction(['cards', 'reviews'])
          const cards = transaction.objectStore('cards').getAll()
          const reviews = transaction.objectStore('reviews').getAll()
          const describe = (record: StoredRecord): StoredRecord =>
            Object.fromEntries(
              Object.entries(record).map(([key, value]) => [
                key,
                value instanceof Date ? `Date ${value.toISOString()}` : value,
              ]),
            )
          transaction.onerror = () => reject(transaction.error)
          transaction.oncomplete = () => {
            database.close()
            resolve({
              cards: (cards.result as StoredRecord[]).map(describe),
              reviews: (reviews.result as StoredRecord[]).map(describe),
            })
          }
        }
      }),
  )
}

async function storedCardKeys(page: Page): Promise<unknown[]> {
  return (await storedUserData(page)).cards.map((card) => card.cardKey)
}

function backupFileInput(page: Page) {
  return page.getByLabel('Restaurer une sauvegarde')
}

/** Answers one kanji of a fresh session, then reloads the home screen: the database is not empty. */
async function answerOneKanji(page: Page): Promise<string> {
  await page.goto('/')
  await page.getByRole('button', { name: 'Commencer' }).click()
  const kanji = page.getByRole('heading', { level: 2 })
  await expect(kanji).toHaveText(/^.$/u)
  const answered = (await kanji.textContent()) ?? ''
  await page.getByRole('button', { name: 'Je ne sais pas' }).click()
  await page.getByRole('button', { name: 'Suivant' }).click()
  await expect(kanji).not.toHaveText(answered)
  await page.reload()
  return answered
}

test('a backup restores the answered card and its review, every date a Date', async ({
  page,
  browser,
  baseURL,
}, testInfo) => {
  const answered = await answerOneKanji(page)
  const saved = await storedUserData(page)
  expect(saved.cards).toEqual([
    expect.objectContaining({
      cardKey: `kanji:${answered}:meaning`,
      due: expect.stringMatching(/^Date /u),
      lastReview: expect.stringMatching(/^Date /u),
      lastRating: 'Again',
    }),
  ])
  expect(saved.reviews).toEqual([
    expect.objectContaining({
      cardKey: `kanji:${answered}:meaning`,
      answeredAt: expect.stringMatching(/^Date /u),
      path: '?',
    }),
  ])

  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Exporter une sauvegarde' }).click(),
  ])
  const fileName = download.suggestedFilename()
  expect(fileName).toMatch(/^tango-backup-\d{4}-\d{2}-\d{2}\.json$/u)
  await expect(page.getByRole('status')).toHaveText(`Sauvegarde exportée : ${fileName}.`)
  const backupPath = testInfo.outputPath(fileName)
  await download.saveAs(backupPath)

  // A fresh browser profile: an empty database, as on a reset phone.
  const freshContext = await browser.newContext({ baseURL })
  const freshPage = await freshContext.newPage()
  const questions: string[] = []
  freshPage.on('dialog', (dialog) => {
    questions.push(dialog.message())
    void dialog.accept()
  })
  await freshPage.goto('/')
  await backupFileInput(freshPage).setInputFiles(backupPath)

  await expect(freshPage.getByRole('status')).toHaveText(
    'Sauvegarde restaurée : 1 carte, 1 révision et 0 note.',
  )
  expect(questions).toEqual([])
  expect(await storedUserData(freshPage)).toEqual(saved)
  await freshContext.close()
})

test('a restore over existing data asks first, and changes nothing when declined', async ({
  page,
}) => {
  const answered = await answerOneKanji(page)

  const questions: string[] = []
  page.once('dialog', (dialog) => {
    questions.push(dialog.message())
    void dialog.dismiss()
  })
  await backupFileInput(page).setInputFiles(FIXTURE)
  await expect
    .poll(() => questions)
    .toEqual(['Données déjà existantes, êtes-vous sûr de vouloir les écraser ?'])
  await expect(page.getByRole('status')).toBeHidden()
  expect(await storedCardKeys(page)).toEqual([`kanji:${answered}:meaning`])

  page.once('dialog', (dialog) => void dialog.accept())
  await backupFileInput(page).setInputFiles(FIXTURE)
  await expect(page.getByRole('status')).toHaveText(RESTORED)
  const restored = await storedUserData(page)
  expect(restored.cards).toEqual([
    expect.objectContaining({
      cardKey: 'kanji:鬱:meaning',
      due: 'Date 2026-12-01T18:30:00.000Z',
      lastReview: 'Date 2026-11-28T18:30:00.000Z',
      // A version 1 file: the last rating comes from the card's latest review (D58).
      lastRating: 'Good',
    }),
  ])
  expect(restored.reviews.map((review) => review.answeredAt)).toEqual([
    'Date 2026-11-27T18:00:00.000Z',
    'Date 2026-11-28T18:30:00.000Z',
  ])
})

test('an invalid backup is rejected with its reason, before any question, and writes nothing', async ({
  page,
}) => {
  const answered = await answerOneKanji(page)
  const questions: string[] = []
  page.on('dialog', (dialog) => {
    questions.push(dialog.message())
    void dialog.accept()
  })
  const backup = JSON.parse(readFileSync(FIXTURE, 'utf8')) as { reviews: StoredRecord[] }
  backup.reviews.push({ ...backup.reviews[0], answeredAt: '2026-11-28' })
  await backupFileInput(page).setInputFiles({
    name: 'tango-backup-2026-11-29.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(backup)),
  })

  await expect(page.getByRole('alert')).toHaveText(
    'Fichier de sauvegarde invalide : révision n° 3 : « answeredAt » : date ISO attendue, ' +
      'trouvée « 2026-11-28 ». Rien n’a été importé.',
  )
  expect(questions).toEqual([])
  expect(await storedCardKeys(page)).toEqual([`kanji:${answered}:meaning`])
})
