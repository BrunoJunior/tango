import { expect, test, type Page } from '@playwright/test'

// page.goBack() stands in for the Android back button: both pop the browser history.

function newCardsTile(page: Page) {
  return page.getByRole('region', { name: 'Nouvelles cartes du jour' })
}

async function saveSettings(page: Page, values: Record<string, string>): Promise<void> {
  await page.getByRole('link', { name: 'Paramètres' }).click()
  for (const [label, value] of Object.entries(values)) {
    await page.getByLabel(label, { exact: true }).fill(value)
  }
  await page.getByRole('button', { name: 'Enregistrer' }).click()
  await expect(page.getByRole('status')).toHaveText('Paramètres enregistrés.')
  await page.getByRole('link', { name: 'Tango, accueil' }).click()
}

test('home shows the new cards of the whole day before Réviser; the tile opens their sheets', async ({
  page,
}) => {
  await page.goto('/')
  // The session size cuts the session, not the new cards of the day (D128).
  await saveSettings(page, { 'Taille maximale de session (10 à 200)': '12' })

  const tile = newCardsTile(page)
  await expect(tile).toContainText('30')
  await expect(tile).toContainText('Kanji : 20')
  await expect(tile).toContainText('Mots : 10')
  await expect(tile).not.toContainText('Lectures')
  // The Réviser tile shows the session that would start, by kind (D87, D128).
  const review = page.getByRole('button', { name: 'Réviser (12 / 30)', exact: true })
  await expect(review).toContainText('12 / 30')
  // Short of room, the new words come before the new kanji (D138).
  await expect(review).toContainText('Kanji : 2')
  await expect(review).toContainText('Mots : 10')
  // Before the button.
  const tileBox = await tile.boundingBox()
  const buttonBox = await page.getByRole('button', { name: /^Réviser/ }).boundingBox()
  expect((tileBox?.y ?? 0) < (buttonBox?.y ?? 0)).toBe(true)

  await tile.getByRole('link').click()
  await expect(
    page.getByRole('heading', { name: 'Nouvelles cartes du jour', level: 2 }),
  ).toBeVisible()
  await expect(page.getByText('Fiche 1 sur 30', { exact: true })).toBeVisible()
  const firstSheet = page
    .getByRole('region', { name: 'Nouvelles cartes, dans l’ordre de priorité' })
    .locator(':scope > div')
    .first()
  await expect(firstSheet).toContainText('Vocabulaire')
  await expect(firstSheet).toContainText('nouveau')
  await expect(firstSheet.getByText('Ajouter une note')).toBeVisible()

  await page.goBack()
  await expect(newCardsTile(page)).toBeVisible()
})

test('with the quotas used up, the tile says so and opens nothing', async ({ page }) => {
  await page.goto('/')
  await saveSettings(page, {
    Kanji: '0',
    'Vocabulaire Jp - Fr': '0',
    'Vocabulaire Fr - Jp': '0',
    Lectures: '0',
  })

  const tile = newCardsTile(page)
  await expect(tile).toContainText('Pas de nouveauté aujourd’hui, reviens demain !')
  await expect(tile.getByRole('link')).toHaveCount(0)

  // Opened directly, the screen says so too.
  await page.goto('/#/new-items')
  await expect(page.getByText('Pas de nouveauté aujourd’hui, reviens demain !')).toBeVisible()
})
