import { expect, test, type Page } from '@playwright/test'

// page.goBack() stands in for the Android back button: both pop the browser history.

const SETTINGS = {
  dailyNewKanji: 20,
  dailyNewWords: 10,
  dailyNewFrJp: 10,
  dailyNewReading: 10,
  maxSessionQuestions: 50,
  dailyMaxReviews: 150,
  targetRetention: 90,
  theme: 'system',
}

/** The first kanji of the reference, in introduction order: 言, 人, 良. */
const LISTED = [
  { cardKey: 'kanji:言:meaning', addedAt: '2026-11-27T10:00:00.000Z' },
  { cardKey: 'kanji:人:meaning', addedAt: '2026-11-28T10:00:00.000Z' },
  { cardKey: 'kanji:良:meaning', addedAt: '2026-11-29T10:00:00.000Z' },
]

function studyListTile(page: Page) {
  return page.getByRole('region', { name: 'Ma liste', exact: true })
}

function addButton(page: Page) {
  return page.getByRole('button', { name: 'Ajouter à ma liste' })
}

/** No new word, which would come before the new kanji (D138): the session holds the kanji only. */
const NO_NEW_WORD = { ...SETTINGS, dailyNewWords: 0 }

/** Restores a backup holding only the given list and settings, then leads home. */
async function restoreList(
  page: Page,
  studyList: readonly object[],
  settings: object = SETTINGS,
): Promise<void> {
  await page.goto('/')
  await page.getByRole('link', { name: 'Paramètres' }).click()
  await page.getByRole('link', { name: 'Sauvegarde' }).click()
  await page.getByLabel('Restaurer une sauvegarde').setInputFiles({
    name: 'tango-backup-2026-11-29.json',
    mimeType: 'application/json',
    buffer: Buffer.from(
      JSON.stringify({
        version: 9,
        exportedAt: '2026-11-29T20:00:00.000Z',
        cards: [],
        reviews: [],
        notes: [],
        sessions: [],
        studyList,
        settings,
      }),
    ),
  })
  await expect(page.getByRole('status')).toContainText(`${studyList.length} carte`)
  await page.getByRole('link', { name: 'Tango, accueil' }).click()
}

/** Each draw keeps its position: the session is in priority order (言, 人, 良) and the right choice first. */
async function keepPriorityOrder(page: Page): Promise<void> {
  await page.addInitScript(() => {
    Math.random = () => 0.999
  })
}

test('the correction offers the list on a wrong answer only, once', async ({ page }) => {
  await keepPriorityOrder(page)
  await restoreList(page, [], NO_NEW_WORD)
  await page.getByRole('button', { name: 'Réviser' }).click()
  const choices = page.locator('.choices').getByRole('button')

  // Right answer: nothing to revise.
  await page.getByRole('button', { name: 'Pas sûr' }).click()
  await choices.getByText('dire', { exact: true }).click()
  await expect(page.getByText('Bonne réponse !')).toBeVisible()
  await expect(addButton(page)).toHaveCount(0)
  await page.getByRole('button', { name: 'Suivant' }).click()

  // Wrong choice: added, then replaced by a confirmation.
  await page.getByRole('button', { name: 'Pas sûr' }).click()
  await choices.nth(1).click()
  await expect(page.getByText('Mauvaise réponse.')).toBeVisible()
  await addButton(page).click()
  await expect(
    page.getByRole('status').filter({ hasText: 'Carte ajoutée à ta liste.' }),
  ).toBeVisible()
  await expect(addButton(page)).toHaveCount(0)
  await page.getByRole('button', { name: 'Suivant' }).click()

  // "Je sais" not recognized: not yet assessed, the button is there.
  await page.getByRole('textbox', { name: /\(facultatif\)$/u }).fill('pas une réponse')
  await page.getByRole('button', { name: 'Je sais' }).click()
  await expect(page.getByRole('button', { name: "J'avais juste" })).toBeVisible()
  await expect(addButton(page)).toBeVisible()

  // Left there: home offers to resume, and counts the card added.
  await page.goto('/')
  await expect(page.getByRole('button', { name: /^Reprendre la session/ })).toBeVisible()
  await expect(studyListTile(page)).toContainText('1')
  await expect(studyListTile(page)).toContainText('Kanji : 1')
})

test('a card already in the list has no button, and its answer changes nothing in the list', async ({
  page,
}) => {
  await keepPriorityOrder(page)
  await restoreList(page, [LISTED[0] ?? {}], NO_NEW_WORD)
  await page.getByRole('button', { name: 'Réviser' }).click()

  await page.getByRole('button', { name: 'Je ne sais pas' }).click()
  await expect(page.getByRole('button', { name: 'Suivant' })).toBeVisible()
  await expect(addButton(page)).toHaveCount(0)
  await page.getByRole('button', { name: 'Suivant' }).click()

  await page.getByRole('button', { name: 'Je ne sais pas' }).click()
  await expect(addButton(page)).toBeVisible()
})

test('home shows the list right below Réviser, and nothing to open when it is empty', async ({
  page,
}) => {
  await page.goto('/')
  const tile = studyListTile(page)
  await expect(tile).toContainText('Aucun élément dans ta liste')
  await expect(tile.getByRole('link')).toHaveCount(0)

  await restoreList(page, LISTED)

  await expect(tile).toContainText('3')
  await expect(tile).toContainText('Kanji : 3')
  const review = await page.getByRole('button', { name: /^Réviser/ }).boundingBox()
  const listed = await tile.boundingBox()
  expect((listed?.y ?? 0) > (review?.y ?? Infinity)).toBe(true)
  // The list is a consultation list: the session is the same as without it.
  await expect(page.getByRole('button', { name: 'Réviser (30)', exact: true })).toBeVisible()

  await tile.getByRole('link').click()
  await expect(page.getByRole('heading', { name: 'Ma liste', level: 2 })).toBeVisible()
  await page.goBack()
  await expect(tile).toBeVisible()
})

test('the list is practised with a score, storing nothing, beside a session to resume (D150)', async ({
  page,
}) => {
  await keepPriorityOrder(page)
  await restoreList(page, LISTED, NO_NEW_WORD)
  // A session interrupted after one answer: the practice is not blocked by it.
  await page.getByRole('button', { name: 'Réviser' }).click()
  await page.getByRole('button', { name: 'Je ne sais pas' }).click()
  await page.getByRole('button', { name: 'Suivant' }).click()
  await page.goto('/')
  await studyListTile(page).getByRole('link').click()

  await expect(page.getByText('Un entraînement : aucune réponse n’est enregistrée.')).toBeVisible()
  await page.getByRole('button', { name: 'Réviser ma liste (3)' }).click()

  // Every card of the list, with the screens of a session.
  await expect(page.getByText('1 / 3')).toBeVisible()
  await page.getByRole('button', { name: 'Pas sûr' }).click()
  await page.locator('.choices').getByRole('button').first().click()
  await expect(page.getByText('Bonne réponse !')).toBeVisible()
  await page.getByRole('button', { name: 'Suivant' }).click()
  for (let count = 0; count < 2; count++) {
    await page.getByRole('button', { name: 'Je ne sais pas' }).click()
    await page.getByRole('button', { name: 'Suivant' }).click()
  }

  // Q+, ? and ?: (0.5 / 3) × 20.
  await expect(page.getByRole('heading', { name: 'Entraînement terminé.' })).toBeVisible()
  await expect(page.getByText('Note : 3,3 / 20')).toBeVisible()
  await expect(page.getByText('Rien n’a été enregistré.')).toBeVisible()
  await page.getByRole('button', { name: 'Retour à l’accueil' }).click()
  await expect(page.getByRole('button', { name: /^Reprendre la session/ })).toBeVisible()

  const counts = await page.evaluate(
    () =>
      new Promise<number[]>((resolve, reject) => {
        const open = indexedDB.open('tango')
        open.onerror = () => reject(open.error)
        open.onsuccess = () => {
          const transaction = open.result.transaction(['reviews', 'sessions'])
          const counted = ['reviews', 'sessions'].map(
            (store) =>
              new Promise<number>((done) => {
                const request = transaction.objectStore(store).count()
                request.onsuccess = () => done(request.result)
              }),
          )
          void Promise.all(counted).then(resolve)
        }
      }),
  )
  // Only the answer and the session interrupted before.
  expect(counts).toEqual([1, 1])
})

test('removing cards keeps the strip in place, then leads home with the last one', async ({
  page,
}) => {
  await restoreList(page, LISTED)
  await studyListTile(page).getByRole('link').click()
  const strip = page.getByRole('region', {
    name: 'Ma liste, de la carte ajoutée en dernier à la première',
  })
  const inView = strip.locator(':scope > div:not([inert])')
  const remove = inView.getByRole('button', { name: 'Retirer de ma liste' })

  // Most recent first: 良, 人, 言.
  await expect(page.getByText('Fiche 1 sur 3', { exact: true })).toBeVisible()
  await expect(inView).toContainText('良')
  await page.getByRole('button', { name: 'Suivant' }).click()
  await expect(page.getByText('Fiche 2 sur 3', { exact: true })).toBeVisible()
  await expect(inView).toContainText('人')

  // The middle one: the next card takes its place. The note typed is saved first.
  await inView.getByText('Ajouter une note').click()
  await inView.getByRole('textbox', { name: /^Ta note/u }).fill('à revoir')
  await remove.click()
  await expect(page.getByText('Carte retirée de ta liste.')).toBeVisible()
  await expect(page.getByText('Fiche 2 sur 2', { exact: true })).toBeVisible()
  await expect(inView).toContainText('言')
  await expect(strip).toBeFocused()
  const notes = await page.evaluate(
    () =>
      new Promise<unknown[]>((resolve, reject) => {
        const open = indexedDB.open('tango')
        open.onerror = () => reject(open.error)
        open.onsuccess = () => {
          const request = open.result.transaction('notes').objectStore('notes').getAll()
          request.onerror = () => reject(request.error)
          request.onsuccess = () => resolve(request.result)
        }
      }),
  )
  expect(notes).toEqual([
    expect.objectContaining({ cardKey: 'kanji:人:meaning', text: 'à revoir' }),
  ])

  // The last one: the previous card comes back.
  await remove.click()
  await expect(page.getByText('Fiche 1 sur 1', { exact: true })).toBeVisible()
  await expect(inView).toContainText('良')

  // The only one: home, in place of the list.
  await remove.click()
  await expect(studyListTile(page)).toContainText('Aucun élément dans ta liste')
  await expect(strip).toBeHidden()
  expect(new URL(page.url()).hash).toBe('#/')
  // No entry was pushed: back leaves the app, it does not return to the list.
  await page.goBack()
  await expect(strip).toBeHidden()
  await expect(studyListTile(page)).toBeHidden()
})
