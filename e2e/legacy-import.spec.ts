import { expect, test, type Page } from '@playwright/test'

const FIXTURE = 'e2e/fixtures/legacy-progress.json'
const IMPORTED = 'Import réussi : 3 kanji, 2 mots et 3 notes.'

function storedCardKeys(page: Page): Promise<string[]> {
  return page.evaluate(
    () =>
      new Promise<string[]>((resolve, reject) => {
        const open = indexedDB.open('tango')
        open.onerror = () => reject(open.error)
        open.onsuccess = () => {
          // Nothing written yet: the app has not created its stores.
          if (!open.result.objectStoreNames.contains('cards')) {
            resolve([])
            return
          }
          const request = open.result.transaction('cards').objectStore('cards').getAllKeys()
          request.onerror = () => reject(request.error)
          request.onsuccess = () => resolve((request.result as string[]).sort())
        }
      }),
  )
}

function storedWordCard(page: Page): Promise<unknown> {
  return page.evaluate(
    () =>
      new Promise((resolve, reject) => {
        const open = indexedDB.open('tango')
        open.onerror = () => reject(open.error)
        open.onsuccess = () => {
          const request = open.result.transaction('cards').objectStore('cards').get('word:25:jp_fr')
          request.onerror = () => reject(request.error)
          request.onsuccess = () => resolve(request.result)
        }
      }),
  )
}

function legacyFileInput(page: Page) {
  return page.getByLabel('Importer l’ancien suivi')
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

/** Answers "Je ne sais pas" until the question shows `shown`, then stops on it. */
async function skipUntil(page: Page, shown: string, total: number): Promise<void> {
  const question = page.getByRole('heading', { level: 2 })
  for (let position = 1; position <= total; position++) {
    await expect(page.getByText(`${position} / ${total}`)).toBeVisible()
    if ((await question.textContent()) === shown) return
    await page.getByRole('button', { name: 'Je ne sais pas' }).click()
    await page.getByRole('button', { name: 'Suivant' }).click()
  }
  throw new Error(`${shown} was never asked`)
}

/** Imports the fixture on December 1, then starts a session from home. */
async function startAfterImport(page: Page): Promise<void> {
  // Replayed on 2026-11-28 at the latest: 人 (failed), 日 (one success), する (one success) and
  // 言う (Hard) are due by December 1, 言 (two successes) is not.
  await page.clock.install({ time: new Date(2026, 11, 1, 10, 0) })
  // Each draw keeps its position: the session stays in priority order (D50), the 4 due items first.
  await page.addInitScript(() => {
    Math.random = () => 0.999
  })
  await page.goto('/')
  await openBackupScreen(page)
  await legacyFileInput(page).setInputFiles(FIXTURE)
  await expect(page.getByRole('status')).toHaveText(IMPORTED)
  await page.getByRole('link', { name: 'Tango, accueil' }).click()
  await page.getByRole('button', { name: 'Réviser' }).click()
}

// The 2 due kanji, the 2 due words, and fresh daily quotas of 20 new kanji and 10 new words.
const SESSION_SIZE = 34

test('the next session offers the due imported kanji, with their notes, and skips the others', async ({
  page,
}) => {
  await startAfterImport(page)

  await skipUntil(page, '人', SESSION_SIZE)
  await page.getByRole('button', { name: 'Je ne sais pas' }).click()
  // The file note is the personal note, in its field; the history is shown, never edited (D115).
  await expect(page.getByRole('textbox', { name: /^Ta note/u })).toHaveValue('confondu avec 入')
  await expect(page.getByText('Historique : 5:L- sens 5:Q+')).toBeVisible()
})

test('a due imported word is asked without furigana, then corrected in full', async ({ page }) => {
  await startAfterImport(page)

  await skipUntil(page, '言う', SESSION_SIZE)
  await expect(page.getByText('verbe (godan)')).toBeVisible()
  await expect(page.locator('h2 rt')).toHaveCount(0)
  await page.getByRole('textbox', { name: 'Traduction (facultatif)' }).fill('dire')
  await page.getByRole('button', { name: 'Je sais' }).click()

  await expect(page.locator('h2 rt')).toHaveText('い')
  const correction = page.locator('dl')
  await expect(correction).toContainText('verbe (godan)')
  await expect(correction).toContainText('いう')
  await expect(correction).toContainText('dire ; s’appeler')
  await expect(correction).toContainText('この動物は日本語で何と言いますか。')
  await expect(correction).toContainText('Comment dit-on cet animal en japonais ?')
  await expect(page.getByRole('textbox', { name: /^Ta note/u })).toHaveValue('synthetic word note')
  // "dire" is one of the meanings of the translation: saved as L+ without self-assessment (D100).
  await expect(page.getByText('Bonne réponse !')).toBeVisible()

  await expect.poll(() => storedWordCard(page)).toMatchObject({ reps: 2, lastRating: 'Good' })
})

test('an import over existing data asks first, and changes nothing when declined', async ({
  page,
}) => {
  const answered = await answerOneQuestion(page)
  await openBackupScreen(page)

  const questions: string[] = []
  page.once('dialog', (dialog) => {
    questions.push(dialog.message())
    void dialog.dismiss()
  })
  await legacyFileInput(page).setInputFiles(FIXTURE)
  await expect
    .poll(() => questions)
    .toEqual(['Données déjà existantes, êtes-vous sûr de vouloir les écraser ?'])
  await expect(page.getByRole('status')).toBeHidden()
  expect(await storedCardKeys(page)).toEqual([answered])

  page.once('dialog', (dialog) => void dialog.accept())
  await legacyFileInput(page).setInputFiles(FIXTURE)
  await expect(page.getByRole('status')).toHaveText(IMPORTED)
  expect(await storedCardKeys(page)).toEqual(
    [
      'kanji:人:meaning',
      'kanji:日:meaning',
      'kanji:言:meaning',
      'word:25:jp_fr',
      'word:4:jp_fr',
    ].sort(),
  )
})

test('an invalid file is rejected with its reason, before any question, and writes nothing', async ({
  page,
}) => {
  const answered = await answerOneQuestion(page)
  await openBackupScreen(page)
  const questions: string[] = []
  page.on('dialog', (dialog) => {
    questions.push(dialog.message())
    void dialog.accept()
  })
  await legacyFileInput(page).setInputFiles({
    name: 'suivi_japonais.json',
    mimeType: 'application/json',
    buffer: Buffer.from(
      JSON.stringify({ version: 5, kanji: { 言: ['vu', 6, 7, '6:L+'] }, vocab: {}, notes: {} }),
    ),
  })

  await expect(page.getByRole('alert')).toHaveText(
    'Fichier de suivi invalide : kanji « 言 » : quiz inconnu « 6 ». Rien n’a été importé.',
  )
  // The file is checked in full before the D45 question (D55).
  expect(questions).toEqual([])
  expect(await storedCardKeys(page)).toEqual([answered])
})

test('a word with a fr_jp history is rejected: the facet was never tested on Claude.ai', async ({
  page,
}) => {
  await page.goto('/')
  await openBackupScreen(page)
  await legacyFileInput(page).setInputFiles({
    name: 'suivi_japonais.json',
    mimeType: 'application/json',
    buffer: Buffer.from(
      JSON.stringify({
        version: 5,
        kanji: {},
        vocab: { '1': { m: 'の', jp_fr: ['vu', 1, 2, '1:?'], fr_jp: ['vu', 1, 2, '1:?'] } },
        notes: {},
      }),
    ),
  })

  await expect(page.getByRole('alert')).toHaveText(
    'Fichier de suivi invalide : mot n° 1 : clé inattendue « fr_jp ». Rien n’a été importé.',
  )
  expect(await storedCardKeys(page)).toEqual([])
})
