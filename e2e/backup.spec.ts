import { readFileSync, truncateSync, writeFileSync } from 'node:fs'
import { gunzipSync, gzipSync } from 'node:zlib'
import { expect, test, type Page } from '@playwright/test'

const FIXTURE = 'e2e/fixtures/backup.json'
const RESTORED =
  'Sauvegarde restaurée : 1 carte, 2 révisions, 1 note, 0 session et 0 carte dans ta liste.'

type StoredRecord = Record<string, unknown>

type StoredUserData = Record<'cards' | 'reviews' | 'sessions', StoredRecord[]>

/** Stored cards, reviews and sessions; a Date shows as "Date <ISO>", so a date stored as text stands out. */
function storedUserData(page: Page): Promise<StoredUserData> {
  return page.evaluate(
    () =>
      new Promise((resolve, reject) => {
        const open = indexedDB.open('tango')
        open.onerror = () => reject(open.error)
        open.onsuccess = () => {
          const database = open.result
          const transaction = database.transaction(['cards', 'reviews', 'sessions'])
          const cards = transaction.objectStore('cards').getAll()
          const reviews = transaction.objectStore('reviews').getAll()
          const sessions = transaction.objectStore('sessions').getAll()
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
              sessions: (sessions.result as StoredRecord[]).map(describe),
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

async function openBackupScreen(page: Page): Promise<void> {
  await page.getByRole('link', { name: 'Paramètres' }).click()
  await page.getByRole('link', { name: 'Sauvegarde' }).click()
  await expect(page.getByRole('heading', { name: 'Sauvegarde', level: 2 })).toBeVisible()
}

/**
 * Answers the first question of a fresh session, then reloads the home screen: the database is not
 * empty. Returns the key of the card created, a kanji or a word one.
 */
async function answerOneQuestion(page: Page): Promise<string> {
  await page.goto('/')
  await page.getByRole('button', { name: 'Réviser' }).click()
  await expect(page.getByText(/^1 \/ \d+$/u)).toBeVisible()
  await page.getByRole('button', { name: 'Je ne sais pas' }).click()
  await page.getByRole('button', { name: 'Suivant' }).click()
  await expect(page.getByText(/^2 \/ \d+$/u)).toBeVisible()
  await page.reload()
  const [answered] = await storedCardKeys(page)
  return String(answered)
}

test('a backup restores the answered card and its review, every date a Date', async ({
  page,
  browser,
  baseURL,
}, testInfo) => {
  const answered = await answerOneQuestion(page)
  const saved = await storedUserData(page)
  expect(saved.cards).toEqual([
    expect.objectContaining({
      cardKey: answered,
      due: expect.stringMatching(/^Date /u),
      lastReview: expect.stringMatching(/^Date /u),
      lastRating: 'Again',
    }),
  ])
  expect(saved.reviews).toEqual([
    expect.objectContaining({
      cardKey: answered,
      answeredAt: expect.stringMatching(/^Date /u),
      path: '?',
    }),
  ])
  // Left on the second question: the session has no end and no score (D75), only its questions.
  expect(saved.sessions).toEqual([
    {
      id: saved.reviews[0]?.sessionId,
      type: 'normal',
      startedAt: expect.stringMatching(/^Date /u),
      questions: expect.arrayContaining([expect.objectContaining({ cardKey: answered })]),
    },
  ])

  // Home keeps only what starts a review: export and imports live on the backup screen.
  await expect(page.getByRole('button', { name: 'Exporter une sauvegarde' })).toBeHidden()
  await openBackupScreen(page)
  // In the page before the export, empty: only its text changes, which is announced (D145).
  await expect(page.getByRole('status')).toBeEmpty()
  const exportButton = page.getByRole('button', { name: 'Exporter une sauvegarde' })
  const [download] = await Promise.all([page.waitForEvent('download'), exportButton.click()])
  const fileName = download.suggestedFilename()
  expect(fileName).toMatch(/^tango-backup-\d{4}-\d{2}-\d{2}\.json\.gz$/u)
  await expect(page.getByRole('status')).toHaveText(`Sauvegarde exportée : ${fileName}.`)
  // Never disabled while busy: the focus stays on it (D145).
  await expect(exportButton).toBeFocused()
  const backupPath = testInfo.outputPath(fileName)
  await download.saveAs(backupPath)
  // Gzip compressed (D146): the same JSON inside.
  const exported = JSON.parse(gunzipSync(readFileSync(backupPath)).toString('utf8')) as {
    version: number
  }
  expect(exported.version).toBeGreaterThan(0)

  // A fresh browser profile: an empty database, as on a reset phone.
  const freshContext = await browser.newContext({ baseURL })
  const freshPage = await freshContext.newPage()
  const questions: string[] = []
  freshPage.on('dialog', (dialog) => {
    questions.push(dialog.message())
    void dialog.accept()
  })
  await freshPage.goto('/')
  await openBackupScreen(freshPage)
  await backupFileInput(freshPage).setInputFiles(backupPath)

  await expect(freshPage.getByRole('status')).toHaveText(
    'Sauvegarde restaurée : 1 carte, 1 révision, 0 note, 1 session, 0 carte dans ta liste et les paramètres.',
  )
  expect(questions).toEqual([])
  // The questions kept to resume the session are not backed up (D80).
  expect(await storedUserData(freshPage)).toEqual({
    ...saved,
    sessions: saved.sessions.map((session) => ({ ...session, questions: undefined })),
  })
  await freshContext.close()
})

test('a backup restores the personal list (D131)', async ({ page, browser, baseURL }, testInfo) => {
  const studyList = (from: Page) => from.getByRole('region', { name: 'Ma liste', exact: true })
  await page.goto('/')
  await page.getByRole('button', { name: 'Réviser' }).click()
  await page.getByRole('button', { name: 'Je ne sais pas' }).click()
  await page.getByRole('button', { name: 'Ajouter à ma liste' }).click()
  await expect(page.getByText('Carte ajoutée à ta liste.')).toBeVisible()
  await page.goto('/')
  // The first question is any kind: the restored tile must match this one, whatever it counts.
  await expect(studyList(page)).toContainText(' : 1')
  const listed = await studyList(page).textContent()
  await openBackupScreen(page)
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Exporter une sauvegarde' }).click(),
  ])
  const backupPath = testInfo.outputPath(download.suggestedFilename())
  await download.saveAs(backupPath)

  const freshContext = await browser.newContext({ baseURL })
  const freshPage = await freshContext.newPage()
  await freshPage.goto('/')
  await openBackupScreen(freshPage)
  await backupFileInput(freshPage).setInputFiles(backupPath)

  await expect(freshPage.getByRole('status')).toHaveText(
    'Sauvegarde restaurée : 1 carte, 1 révision, 0 note, 1 session, 1 carte dans ta liste et les paramètres.',
  )
  await freshPage.getByRole('link', { name: 'Tango, accueil' }).click()
  await expect(studyList(freshPage)).toHaveText(listed ?? '')
  await freshContext.close()
})

test('a restore over existing data asks first, and changes nothing when declined', async ({
  page,
}) => {
  const answered = await answerOneQuestion(page)
  await openBackupScreen(page)

  const questions: string[] = []
  page.once('dialog', (dialog) => {
    questions.push(dialog.message())
    void dialog.dismiss()
  })
  await backupFileInput(page).setInputFiles(FIXTURE)
  await expect
    .poll(() => questions)
    .toEqual(['Données déjà existantes, êtes-vous sûr de vouloir les écraser ?'])
  await expect(page.getByRole('status')).toBeEmpty()
  expect(await storedCardKeys(page)).toEqual([answered])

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
  // A version 1 file has no sessions: the one just started is replaced like everything else.
  expect(restored.sessions).toEqual([])
})

test('an invalid backup is rejected with its reason, before any question, and writes nothing', async ({
  page,
}) => {
  const answered = await answerOneQuestion(page)
  await openBackupScreen(page)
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
  expect(await storedCardKeys(page)).toEqual([answered])
})

test('a backup over 20 MB is refused before reading, writes nothing, refused aloud again (D146, D145)', async ({
  page,
}, testInfo) => {
  const answered = await answerOneQuestion(page)
  await openBackupScreen(page)
  // A sparse file: a path, not a 20 MB buffer sent to the browser.
  const oversized = testInfo.outputPath('tango-backup-oversized.json')
  writeFileSync(oversized, '')
  truncateSync(oversized, 20 * 1024 * 1024 + 1)
  // Every change of the alert's text, from the page itself: a later read could miss the empty one.
  await page.evaluate(() => {
    const texts: string[] = []
    Object.assign(window, { alertTexts: texts })
    new MutationObserver(() => {
      const text = document.querySelector('[role="alert"]')?.textContent ?? ''
      if (texts.at(-1) !== text) texts.push(text)
    }).observe(document.body, { childList: true, subtree: true, characterData: true })
  })
  await backupFileInput(page).setInputFiles(oversized)

  // Read, its zero bytes would be refused as unreadable JSON instead.
  const refusal = 'Fichier trop volumineux : 20 Mo au plus. Rien n’a été importé.'
  await expect(page.getByRole('alert')).toHaveText(refusal)
  // Picked again: the alert empties before the same text comes back, so it is announced (D145).
  await backupFileInput(page).setInputFiles(oversized)
  await expect
    .poll(() => page.evaluate(() => (window as unknown as { alertTexts: string[] }).alertTexts))
    .toEqual([refusal, '', refusal])
  expect(await storedCardKeys(page)).toEqual([answered])
})

test('a gzip backup over 20 MB once decompressed, or corrupt, is refused and writes nothing (D146)', async ({
  page,
}) => {
  const answered = await answerOneQuestion(page)
  await openBackupScreen(page)
  // About 20 kB on disk: only the decompressed size can catch it.
  await backupFileInput(page).setInputFiles({
    name: 'tango-backup-bomb.json.gz',
    mimeType: 'application/gzip',
    buffer: gzipSync(Buffer.alloc(20 * 1024 * 1024 + 1, ' ')),
  })
  await expect(page.getByRole('alert')).toHaveText(
    'Fichier de sauvegarde invalide : plus de 20 Mo une fois décompressé. Rien n’a été importé.',
  )

  const truncated = gzipSync(readFileSync(FIXTURE)).subarray(0, 40)
  await backupFileInput(page).setInputFiles({
    name: 'tango-backup-corrupt.json.gz',
    mimeType: 'application/gzip',
    buffer: truncated,
  })
  await expect(page.getByRole('alert')).toHaveText(
    'Fichier de sauvegarde invalide : archive gzip illisible. Rien n’a été importé.',
  )
  expect(await storedCardKeys(page)).toEqual([answered])
})

function reminderTile(page: Page) {
  return page.getByRole('region', { name: 'Sauvegarde à faire' })
}

test('home reminds to export until an export, only with data (D137)', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('region', { name: 'Ma liste', exact: true })).toBeVisible()
  // A fresh install has nothing to lose.
  await expect(reminderTile(page)).toBeHidden()

  await answerOneQuestion(page)
  await expect(reminderTile(page)).toContainText('Jamais sauvegardé')
  await reminderTile(page).getByRole('link').click()
  await expect(page.getByRole('heading', { name: 'Sauvegarde', level: 2 })).toBeVisible()
  await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Exporter une sauvegarde' }).click(),
  ])
  await page.goBack()
  await expect(page.getByRole('region', { name: 'Ma liste', exact: true })).toBeVisible()
  await expect(reminderTile(page)).toBeHidden()
})

test('the reminder comes back 7 study days after the export, a restore never clears it (D137)', async ({
  page,
}) => {
  await page.clock.install({ time: new Date(2026, 11, 13, 10, 0) })
  await page.goto('/')
  await openBackupScreen(page)
  await backupFileInput(page).focus()
  await backupFileInput(page).setInputFiles(FIXTURE)
  await expect(page.getByRole('status')).toHaveText(RESTORED)
  // Never disabled while busy: the focus stays on it (D145).
  await expect(backupFileInput(page)).toBeFocused()
  await page.getByRole('link', { name: 'Tango, accueil' }).click()
  await expect(reminderTile(page)).toContainText('Jamais sauvegardé')

  await page.evaluate(() =>
    localStorage.setItem('tango.lastExport', new Date(2026, 11, 7, 10).toISOString()),
  )
  await page.reload()
  await expect(page.getByRole('region', { name: 'Ma liste', exact: true })).toBeVisible()
  await expect(reminderTile(page)).toBeHidden()

  await page.evaluate(() =>
    localStorage.setItem('tango.lastExport', new Date(2026, 11, 6, 10).toISOString()),
  )
  await page.reload()
  await expect(reminderTile(page)).toContainText('Dernière sauvegarde le dim. 6 déc. 2026')
})

test('the commands sit at the top, right under the title (D93)', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/')
  await openBackupScreen(page)

  const titleBottom = await page
    .getByRole('heading', { name: 'Sauvegarde', level: 2 })
    .evaluate((title) => title.getBoundingClientRect().bottom)
  const exportTop = await page
    .getByRole('button', { name: 'Exporter une sauvegarde' })
    .evaluate((button) => button.getBoundingClientRect().top)
  // One gap of the main column (1rem), not the empty height of the screen.
  expect(exportTop - titleBottom).toBeLessThanOrEqual(16)
})

test('a restored card imported from the old progress file shows its history, never editable (D54, D115)', async ({
  page,
}) => {
  await page.clock.install({ time: new Date(2026, 11, 1, 10, 0) })
  // Each draw keeps its position: the session stays in priority order (D50).
  await page.addInitScript(() => {
    Math.random = () => 0.999
  })
  await page.goto('/')
  await openBackupScreen(page)
  await page.getByLabel('Restaurer une sauvegarde').setInputFiles({
    name: 'tango.json',
    mimeType: 'application/json',
    buffer: Buffer.from(
      JSON.stringify({
        version: 1,
        exportedAt: '2026-11-30T20:00:00.000Z',
        // No lastRating: inferred from the interval (D58).
        cards: [
          {
            cardKey: 'kanji:人:meaning',
            state: 'review',
            due: '2026-11-29T08:00:00.000Z',
            stability: 0.4,
            difficulty: 7,
            scheduledDays: 1,
            learningSteps: 0,
            reps: 2,
            lapses: 0,
            lastReview: '2026-11-28T08:00:00.000Z',
          },
        ],
        reviews: [],
        notes: [
          { cardKey: 'kanji:人:meaning', text: 'confondu avec 入' },
          { cardKey: 'kanji:人:meaning', text: 'Historique : 5:L- sens 5:Q+' },
        ],
      }),
    ),
  })
  await expect(page.getByRole('status')).toHaveText(
    'Sauvegarde restaurée : 1 carte, 0 révision, 2 notes, 0 session et 0 carte dans ta liste.',
  )
  await page.getByRole('link', { name: 'Tango, accueil' }).click()
  await page.getByRole('button', { name: 'Réviser' }).click()

  await expect(page.getByRole('heading', { name: '人', level: 2 })).toBeVisible()
  await page.getByRole('button', { name: 'Je ne sais pas' }).click()
  await expect(page.getByRole('textbox', { name: /^Ta note/u })).toHaveValue('confondu avec 入')
  await expect(page.getByText('Historique : 5:L- sens 5:Q+')).toBeVisible()
})
