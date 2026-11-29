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

function legacyFileInput(page: Page) {
  return page.getByLabel('Importer l’ancien suivi')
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

test('the next session offers the due imported kanji, with their notes, and skips the others', async ({
  page,
}) => {
  // Up to 22 answers, each waiting out the 350 ms tap guard (D43), before 人 shows up.
  test.slow()
  // Replayed on 2026-11-28 at the latest: 人 (failed) and 日 (one success) are due by December 1,
  // 言 (two successes) is not.
  await page.clock.install({ time: new Date(2026, 11, 1, 10, 0) })
  await page.goto('/')
  await legacyFileInput(page).setInputFiles(FIXTURE)
  await expect(page.getByRole('status')).toHaveText(IMPORTED)

  await page.getByRole('button', { name: 'Commencer' }).click()
  // The 2 due kanji and a fresh daily quota of 20 new ones: 言 is neither due nor new.
  await expect(page.getByText('1 / 22')).toBeVisible()

  const kanji = page.getByRole('heading', { level: 2 })
  for (let position = 1; position <= 22; position++) {
    await expect(page.getByText(`${position} / 22`)).toBeVisible()
    const shown = await kanji.textContent()
    await page.getByRole('button', { name: 'Je ne sais pas' }).click()
    if (shown === '人') break
    await page.getByRole('button', { name: 'Suivant' }).click()
  }
  await expect(kanji).toHaveText('人')
  await expect(page.getByText('confondu avec 入')).toBeVisible()
  await expect(page.getByText('Historique : 5:L- sens 5:Q+')).toBeVisible()
})

test('an import over existing data asks first, and changes nothing when declined', async ({
  page,
}) => {
  const answered = await answerOneKanji(page)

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
  expect(await storedCardKeys(page)).toEqual([`kanji:${answered}:meaning`])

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
  const answered = await answerOneKanji(page)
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
  expect(await storedCardKeys(page)).toEqual([`kanji:${answered}:meaning`])
})
