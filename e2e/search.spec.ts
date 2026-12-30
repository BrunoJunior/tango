import { expect, test, type Page } from '@playwright/test'

// page.goBack() stands in for the Android back button: both pop the browser history.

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

async function search(page: Page, query: string): Promise<void> {
  await page.getByRole('searchbox', { name: 'Kanji, mot, lecture ou sens en français' }).fill(query)
  await page.getByRole('searchbox').press('Enter')
}

function sheet(page: Page, index: number) {
  return page
    .getByRole('region', { name: 'Résultats, du plus proche au moins proche' })
    .locator(':scope > div')
    .nth(index)
}

test.beforeEach(async ({ page }) => {
  await page.goto('/')
  await page.getByRole('link', { name: 'Recherche' }).click()
  await expect(page.getByRole('heading', { name: 'Recherche', level: 2 })).toBeVisible()
})

test('a French search shows the sheets; back leads to the field, query kept, then home', async ({
  page,
}) => {
  await search(page, 'Manger')

  await expect(page.getByRole('heading', { name: 'Résultats pour « Manger »' })).toBeVisible()
  await expect(page.getByText('Fiche 1 sur 8', { exact: true })).toBeVisible()
  // Exact translation first, words before kanji.
  await expect(sheet(page, 0)).toContainText('たべる')
  await expect(sheet(page, 0)).toContainText('nouveau')
  // Held, never disabled, while the note of the sheet is saved: the focus stays on it (D145).
  await sheet(page, 0).getByText('Ajouter une note').click()
  await sheet(page, 0)
    .getByRole('textbox', { name: /^Ta note/u })
    .fill('たべる')
  const next = page.getByRole('button', { name: 'Suivant' })
  await next.click()
  await expect(page.getByText('Fiche 2 sur 8', { exact: true })).toBeVisible()
  await expect(next).toBeFocused()

  await page.goBack()
  await expect(page.getByRole('searchbox')).toHaveValue('Manger')
  await page.goBack()
  await expect(page.getByRole('button', { name: /^Réviser/ })).toBeVisible()
})

test('a kana search finds the word and the kanji read so; none found says so', async ({ page }) => {
  await search(page, 'タベル')

  await expect(page.getByText('Fiche 1 sur 2', { exact: true })).toBeVisible()
  await expect(sheet(page, 0)).toContainText('manger')
  await page.getByRole('button', { name: 'Suivant' }).click()
  await expect(page.getByText('Fiche 2 sur 2', { exact: true })).toBeVisible()
  await expect(sheet(page, 1).getByRole('heading', { level: 3 })).toHaveText('食')

  await page.goBack()
  // In the page before the search, empty: only its text changes, which is announced (D145).
  await expect(page.getByRole('status')).toBeEmpty()
  await page.getByRole('searchbox').fill('zzz')
  const searchButton = page.getByRole('button', { name: 'Rechercher' })
  await searchButton.click()
  await expect(page.getByRole('status')).toHaveText('Aucun résultat pour « zzz ».')
  // Never disabled while busy: the focus stays on it (D145).
  await expect(searchButton).toBeFocused()
})

test('a kanji typed alone gives its sheet first; many matches are capped', async ({ page }) => {
  await search(page, '食')

  await expect(sheet(page, 0).getByRole('heading', { level: 3 })).toHaveText('食')
  await expect(sheet(page, 0)).toContainText('Kanji')
  await expect(sheet(page, 0)).toContainText('Clés食 manger')
  await expect(sheet(page, 1)).toContainText('repas')
  // A word sheet shows its jp_fr card: the ribbon in the JP → FR colour (D120, D125).
  await expect(sheet(page, 1).getByText('Vocabulaire', { exact: true })).toHaveCSS(
    'background-color',
    'rgb(67, 56, 202)',
  )

  await page.goBack()
  await search(page, 'a')
  await expect(page.getByText('50 premiers résultats sur', { exact: false })).toBeVisible()
  await expect(page.getByText('Fiche 1 sur 50', { exact: true })).toBeVisible()

  // Only the sheet in view and its neighbours are drawn (D122); a swipe keeps the note typed in a
  // sheet, even one swiped far away (D120).
  const strip = page.getByRole('region', { name: 'Résultats, du plus proche au moins proche' })
  expect(await strip.evaluate((element) => element.children.length)).toBe(50)
  expect(
    await strip.evaluate(
      (element) => [...element.children].filter((child) => child.firstElementChild).length,
    ),
  ).toBe(2)
  await sheet(page, 0).getByText('Ajouter une note').click()
  const field = sheet(page, 0).getByRole('textbox', { name: /^Ta note/u })
  await field.fill('pas encore enregistrée')
  await strip.evaluate((element) => element.scrollTo({ left: element.clientWidth * 49 }))
  await expect(page.getByText('Fiche 50 sur 50', { exact: true })).toBeVisible()
  await expect(sheet(page, 0)).toBeEmpty()
  await strip.evaluate((element) => element.scrollTo({ left: 0 }))
  await expect(page.getByText('Fiche 1 sur 50', { exact: true })).toBeVisible()
  await expect(field).toHaveValue('pas encore enregistrée')
})

test('a note edited on a sheet is the jp_fr note of the word, there on the next search', async ({
  page,
}) => {
  await search(page, '水')
  await page.getByRole('button', { name: 'Suivant' }).click()
  const word = sheet(page, 1)
  await expect(word).toContainText('eau')
  await word.getByText('Ajouter une note').click()
  await word.getByRole('textbox', { name: /^Ta note/u }).fill('みず, pas すい')
  await word.getByRole('button', { name: 'Enregistrer la note' }).click()

  await expect(word.getByRole('status')).toHaveText('Note enregistrée.')
  expect(await storedNotes(page)).toEqual([{ cardKey: 'word:337:jp_fr', text: 'みず, pas すい' }])

  await page.goBack()
  await page.getByRole('searchbox').press('Enter')
  await expect(sheet(page, 1).getByRole('textbox', { name: /^Ta note/u })).toHaveValue(
    'みず, pas すい',
  )
})

test('from the sheets, the magnifier goes back to the field once; a reload leads to the field', async ({
  page,
}) => {
  await search(page, 'Manger')
  await expect(page.getByText('Fiche 1 sur 8', { exact: true })).toBeVisible()

  await page.getByRole('link', { name: 'Recherche' }).click()
  await expect(page.getByRole('searchbox')).toHaveValue('Manger')
  await page.goBack()
  await expect(page.getByRole('button', { name: /^Réviser/ })).toBeVisible()

  await page.getByRole('link', { name: 'Recherche' }).click()
  await search(page, 'Manger')
  await expect(page.getByText('Fiche 1 sur 8', { exact: true })).toBeVisible()
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Recherche', level: 2 })).toBeVisible()
  await expect(page.getByRole('searchbox')).toBeVisible()
})

test('opened from the header, Recherche shows an empty field, focused', async ({ page }) => {
  const field = page.getByRole('searchbox')
  await search(page, 'zzz')
  await expect(page.getByRole('status')).not.toBeEmpty()
  await page.getByRole('link', { name: 'Statistiques' }).click()
  await page.getByRole('link', { name: 'Recherche' }).click()
  await expect(field).toHaveValue('')
  await expect(field).toBeFocused()
  await expect(page.getByRole('status')).toBeEmpty()

  // Back from the sheets keeps the query; opened from the header again, it is gone.
  await search(page, 'Manger')
  await expect(page.getByText('Fiche 1 sur 8', { exact: true })).toBeVisible()
  await page.goBack()
  await expect(field).toHaveValue('Manger')
  await page.getByRole('link', { name: 'Statistiques' }).click()
  await page.getByRole('link', { name: 'Recherche' }).click()
  await expect(field).toHaveValue('')
})

test('« Suivant » saves the note typed on a sheet; a refused note keeps the sheet', async ({
  page,
}) => {
  await search(page, '水')
  const kanji = sheet(page, 0)
  await kanji.getByText('Ajouter une note').click()
  const field = kanji.getByRole('textbox', { name: /^Ta note/u })

  await field.fill('Historique : sens')
  await page.getByRole('button', { name: 'Suivant' }).click()
  await expect(kanji.getByRole('alert')).toContainText('Rien n’a été enregistré.')
  await expect(page.getByText('Fiche 1 sur 2', { exact: true })).toBeVisible()
  await expect(field).toBeFocused()

  await field.fill('eau, みず')
  await page.getByRole('button', { name: 'Suivant' }).click()
  await expect(page.getByText('Fiche 2 sur 2', { exact: true })).toBeVisible()
  expect(await storedNotes(page)).toEqual([{ cardKey: 'kanji:水:meaning', text: 'eau, みず' }])
})

test('on one line, the position sits halfway between the buttons (#175)', async ({ page }) => {
  await search(page, 'Manger')
  const position = page.getByText('1 / 8', { exact: true })
  await expect(position).toBeVisible()

  const previous = await page.getByRole('button', { name: 'Précédent' }).boundingBox()
  const next = await page.getByRole('button', { name: 'Suivant' }).boundingBox()
  const shown = await position.boundingBox()
  if (!previous || !next || !shown) throw new Error('buttons and position expected')
  const leftGap = shown.x - (previous.x + previous.width)
  const rightGap = next.x - (shown.x + shown.width)
  expect(Math.abs(leftGap - rightGap)).toBeLessThanOrEqual(2)
})

test('at 320 px with a 200 % text size, the sheets fit the screen, buttons apart (D144)', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 640 })
  await page.evaluate(() => (document.documentElement.style.fontSize = '200%'))
  await search(page, 'Manger')
  await expect(page.getByText('Fiche 1 sur 8', { exact: true })).toBeVisible()

  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320)
  const previous = await page.getByRole('button', { name: 'Précédent' }).boundingBox()
  const next = await page.getByRole('button', { name: 'Suivant' }).boundingBox()
  if (!previous || !next) throw new Error('both buttons expected')
  expect(next.y).toBeGreaterThanOrEqual(previous.y + previous.height)
  expect(next.x + next.width).toBeLessThanOrEqual(320)
  // No value of a sheet sticks out of it, beside a label too wide for two columns.
  expect(
    await sheet(page, 0).evaluate((element) => {
      const right = element.getBoundingClientRect().right
      return [...element.querySelectorAll('dd')].every(
        (value) => value.getBoundingClientRect().right <= right,
      )
    }),
  ).toBe(true)
})

test('a note deleted on a sheet keeps its tile open with the confirmation', async ({ page }) => {
  await search(page, '水')
  const kanji = sheet(page, 0)
  await kanji.getByText('Ajouter une note').click()
  const field = kanji.getByRole('textbox', { name: /^Ta note/u })
  await field.fill('eau')
  await kanji.getByRole('button', { name: 'Enregistrer la note' }).click()
  await expect(kanji.getByRole('status')).toHaveText('Note enregistrée.')

  await page.goBack()
  await page.getByRole('searchbox').press('Enter')
  await field.fill('')
  await kanji.getByRole('button', { name: 'Enregistrer la note' }).click()
  await expect(kanji.getByRole('status')).toHaveText('Note supprimée.')
  await expect(field).toBeVisible()
})
