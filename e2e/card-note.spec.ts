import { expect, test, type Page } from '@playwright/test'

interface StoredNote {
  cardKey: string
  text: string
}

function storedNotes(page: Page): Promise<StoredNote[]> {
  return page.evaluate(
    () =>
      new Promise<StoredNote[]>((resolve, reject) => {
        const open = indexedDB.open('tango')
        open.onerror = () => reject(open.error)
        open.onsuccess = () => {
          const request = open.result.transaction('notes').objectStore('notes').getAll()
          request.onerror = () => reject(request.error)
          request.onsuccess = () =>
            resolve(
              (request.result as StoredNote[]).map(({ cardKey, text }) => ({ cardKey, text })),
            )
        }
      }),
  )
}

function noteField(page: Page) {
  return page.getByRole('textbox', { name: /^Ta note/u })
}

async function openBackupScreen(page: Page): Promise<void> {
  await page.getByRole('link', { name: 'Paramètres' }).click()
  await page.getByRole('link', { name: 'Sauvegarde' }).click()
  await expect(page.getByRole('heading', { name: 'Sauvegarde', level: 2 })).toBeVisible()
}

test('a note saved on a correction comes back on the next one, after a restore too', async ({
  page,
  browser,
  baseURL,
}, testInfo) => {
  await page.clock.install({ time: new Date(2026, 10, 29, 10, 0) })
  await page.goto('/')
  await page.getByRole('button', { name: 'Réviser' }).click()
  await page.getByRole('button', { name: 'Je ne sais pas' }).click()
  const asked = await page.getByRole('heading', { level: 2 }).textContent()
  // No note yet: the field is folded away, so that the buttons stay in view.
  await expect(noteField(page)).toBeHidden()
  await page.getByText('Ajouter une note').click()
  await expect(noteField(page)).toHaveValue('')

  // Taken for an imported history once saved: refused on the way out, the correction kept.
  await noteField(page).fill('Historique : sens')
  await page.getByRole('button', { name: 'Suivant' }).click()
  await expect(page.getByRole('alert')).toHaveText(
    'Note : « Historique : » est réservé à l’historique importé. Rien n’a été enregistré.',
  )
  await expect(noteField(page)).toHaveValue('Historique : sens')
  await expect(page.getByRole('heading', { level: 2 }).first()).toHaveText(asked ?? '')
  await expect(noteField(page)).toBeFocused()
  await expect(noteField(page)).toHaveAttribute('aria-invalid', 'true')

  await noteField(page).fill('  confondu avec 二 ')
  const saveButton = page.getByRole('button', { name: 'Enregistrer la note' })
  await saveButton.click()
  await expect(page.getByRole('status')).toHaveText('Note enregistrée.')
  // Never disabled while saving: the focus stays on it (D145).
  await expect(saveButton).toBeFocused()
  await expect(page.getByRole('alert')).toBeHidden()
  // Still on the same correction, its answer saved once (D42).
  await expect(noteField(page)).toHaveValue('confondu avec 二')
  await expect(page.getByRole('heading', { level: 2 }).first()).toHaveText(asked ?? '')
  await expect(page.getByRole('button', { name: 'Suivant' })).toBeVisible()
  expect(await storedNotes(page)).toEqual([
    { cardKey: expect.any(String), text: 'confondu avec 二' },
  ])

  await page.reload()
  await openBackupScreen(page)
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Exporter une sauvegarde' }).click(),
  ])
  const backupPath = testInfo.outputPath(download.suggestedFilename())
  await download.saveAs(backupPath)

  // A fresh profile on the next study day: the failed card is due, asked first (priority order).
  const freshContext = await browser.newContext({ baseURL })
  const freshPage = await freshContext.newPage()
  await freshPage.clock.install({ time: new Date(2026, 10, 30, 10, 0) })
  await freshPage.addInitScript(() => {
    Math.random = () => 0.999
  })
  await freshPage.goto('/')
  await openBackupScreen(freshPage)
  await freshPage.getByLabel('Restaurer une sauvegarde').setInputFiles(backupPath)
  await expect(freshPage.getByRole('status')).toHaveText(
    'Sauvegarde restaurée : 1 carte, 1 révision, 1 note, 1 session, 0 carte dans ta liste et les paramètres.',
  )
  await freshPage.getByRole('link', { name: 'Tango, accueil' }).click()
  await freshPage.getByRole('button', { name: 'Réviser' }).click()
  await freshPage.getByRole('button', { name: 'Je ne sais pas' }).click()
  await expect(freshPage.getByRole('heading', { level: 2 }).first()).toHaveText(asked ?? '')
  // A card with a note: the field is open and filled.
  await expect(noteField(freshPage)).toBeVisible()
  await expect(noteField(freshPage)).toHaveValue('confondu avec 二')

  // Cleared, then left by "Suivant" before saving: saved on the way, so deleted.
  await noteField(freshPage).fill('')
  await freshPage.getByRole('button', { name: 'Suivant' }).click()
  await expect(freshPage.getByText(/^2 \/ \d+$/u)).toBeVisible()
  expect(await storedNotes(freshPage)).toEqual([])
  await freshContext.close()
})
