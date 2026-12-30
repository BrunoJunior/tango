import { expect, test, type Page } from '@playwright/test'

// page.goBack() stands in for the Android back button: both pop the browser history.

test('back from a header screen returns home, even after the other one, then leaves', async ({
  page,
}) => {
  await page.goto('/')
  await page.getByRole('link', { name: 'Statistiques' }).click()
  await expect(page.getByRole('heading', { name: 'Statistiques' })).toBeVisible()
  await page.getByRole('link', { name: 'Paramètres' }).click()
  await expect(page.getByRole('heading', { name: 'Paramètres' })).toBeVisible()

  await page.goBack()
  await expect(page.getByRole('button', { name: /^Réviser/ })).toBeVisible()
  await page.goBack()
  expect(page.url()).toBe('about:blank')
})

test('the backup screen stacks once above Settings; another header screen opens above home', async ({
  page,
}) => {
  await page.goto('/')
  const home = page.getByRole('button', { name: /^Réviser/ })
  const settings = page.getByRole('heading', { name: 'Paramètres', level: 2 })
  const openBackup = async () => {
    await page.getByRole('link', { name: 'Paramètres' }).click()
    await page.getByRole('link', { name: 'Sauvegarde' }).click()
    await expect(page.getByRole('heading', { name: 'Sauvegarde', level: 2 })).toBeVisible()
  }

  await openBackup()
  await page.goBack()
  await expect(settings).toBeVisible()
  await page.goBack()
  await expect(home).toBeVisible()

  // The Settings icon goes back to Settings instead of stacking it twice (D98).
  await openBackup()
  await page.getByRole('link', { name: 'Paramètres' }).click()
  await expect(settings).toBeVisible()
  await page.goBack()
  await expect(home).toBeVisible()

  // The Stats icon opens Stats right above home, not above Settings (D82).
  await openBackup()
  await page.getByRole('link', { name: 'Statistiques' }).click()
  await expect(page.getByRole('heading', { name: 'Statistiques', level: 2 })).toBeVisible()
  await page.goBack()
  await expect(home).toBeVisible()
  await page.goBack()
  expect(page.url()).toBe('about:blank')
})

test('the title leads home without stacking an entry: back from home still leaves (D84)', async ({
  page,
}) => {
  await page.goto('/')
  const title = page.getByRole('link', { name: 'Tango, accueil' })
  await expect(title).toHaveAttribute('aria-current', 'page')
  await expect(page.getByRole('heading', { name: 'Tango' })).toBeVisible()
  expect((await title.boundingBox())?.height).toBeGreaterThanOrEqual(48)
  await title.click()

  await page.getByRole('link', { name: 'Statistiques' }).click()
  await title.click()
  await expect(page.getByRole('button', { name: /^Réviser/ })).toBeVisible()
  // Two entries back from the backup screen, above Settings.
  await page.getByRole('link', { name: 'Statistiques' }).click()
  await page.getByRole('link', { name: 'Paramètres' }).click()
  await page.getByRole('link', { name: 'Sauvegarde' }).click()
  await expect(page.getByRole('heading', { name: 'Sauvegarde', level: 2 })).toBeVisible()
  await title.click()
  await expect(page.getByRole('button', { name: /^Réviser/ })).toBeVisible()
  await page.goBack()
  expect(page.url()).toBe('about:blank')
})

test('the title leads home after a reload or a direct open, back from home still leaves', async ({
  page,
}) => {
  await page.goto('/#/settings')
  await page.getByRole('link', { name: 'Tango, accueil' }).click()
  await expect(page.getByRole('button', { name: /^Réviser/ })).toBeVisible()
  await page.getByRole('link', { name: 'Paramètres' }).click()
  await page.getByRole('link', { name: 'Sauvegarde' }).click()
  await page.reload()
  await page.getByRole('link', { name: 'Tango, accueil' }).click()
  await expect(page.getByRole('button', { name: /^Réviser/ })).toBeVisible()
  await page.goBack()
  expect(page.url()).toBe('about:blank')
})

test('a double tap on a header icon or the title goes back once (D82)', async ({ page }) => {
  await page.goto('/#/stats')
  await page.goto('/#/')
  await page.getByRole('link', { name: 'Paramètres' }).click()
  await page.getByRole('link', { name: 'Sauvegarde' }).click()
  await page.getByRole('link', { name: 'Statistiques' }).dblclick()
  await expect(page.getByRole('heading', { name: 'Statistiques', level: 2 })).toBeVisible()
  await page.getByRole('link', { name: 'Tango, accueil' }).dblclick()
  await expect(page.getByRole('button', { name: /^Réviser/ })).toBeVisible()
})

test('the header fits on one line at 320 px with a 125 % text size (D84)', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 })
  await page.goto('/')
  await page.evaluate(() => (document.documentElement.style.fontSize = '125%'))
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320)
  const box = await page.getByRole('link', { name: 'Statistiques' }).boundingBox()
  expect(box).toMatchObject({ width: 48, height: 48 })
})

test('at 320 px with a 200 % text size, the header wraps and every icon takes its tap (D144)', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 640 })
  await page.goto('/')
  await page.evaluate(() => (document.documentElement.style.fontSize = '200%'))
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320)
  for (const name of ['Tango, accueil', 'Recherche', 'Statistiques', 'Paramètres']) {
    const link = page.getByRole('link', { name })
    // The element under the centre of the link is the link itself or its drawing, not a neighbour.
    expect(
      await link.evaluate((element) => {
        const { x, y, width, height } = element.getBoundingClientRect()
        return element.contains(document.elementFromPoint(x + width / 2, y + height / 2))
      }),
      name,
    ).toBe(true)
  }
  await page.getByRole('link', { name: 'Paramètres' }).click()
  await expect(page.getByRole('heading', { name: 'Paramètres', level: 2 })).toBeVisible()
})

test('back during a session returns home, which offers to resume it', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Réviser' }).click()
  await expect(page.getByText('1 / 30', { exact: true })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Paramètres' })).toBeHidden()
  await expect(page.getByRole('link', { name: 'Tango, accueil' })).toBeHidden()
  await expect(page.getByRole('heading', { name: 'Tango' })).toBeVisible()
  await page.getByRole('button', { name: 'Je ne sais pas' }).click()
  await expect(page.getByRole('button', { name: 'Suivant' })).toBeVisible()

  // The answer was saved before the correction showed (D42): the session resumes after it.
  await page.goBack()
  await page.getByRole('button', { name: 'Reprendre la session (2 / 30)' }).click()
  await expect(page.getByText('2 / 30', { exact: true })).toBeVisible()
  await page.goBack()
  await expect(page.getByRole('button', { name: 'Reprendre la session (2 / 30)' })).toBeVisible()

  // No session entry left behind home: back from home leaves the app.
  await page.goBack()
  expect(page.url()).toBe('about:blank')
})

/** Holds every table in a write transaction until the returned function is called. */
async function holdDatabase(page: Page): Promise<() => Promise<void>> {
  await page.evaluate(
    () =>
      new Promise<void>((resolve, reject) => {
        const open = indexedDB.open('tango')
        // Never create the database: the app must have opened it first.
        open.onupgradeneeded = () => open.transaction?.abort()
        open.onerror = () => reject(open.error)
        open.onsuccess = () => {
          const database = open.result
          const transaction = database.transaction([...database.objectStoreNames], 'readwrite')
          const store = transaction.objectStore(database.objectStoreNames[0] ?? '')
          const held = window as unknown as { tangoHeld: boolean }
          held.tangoHeld = true
          // A transaction stays open while it has a pending request: one after another.
          const keepOpen = (): void => {
            if (held.tangoHeld) store.count().onsuccess = keepOpen
          }
          keepOpen()
          transaction.oncomplete = () => database.close()
          resolve()
        }
      }),
  )
  return () =>
    page.evaluate(() => {
      ;(window as unknown as { tangoHeld: boolean }).tangoHeld = false
    })
}

test('the backup screen cannot be left during a restore, so its outcome is never lost (D86)', async ({
  page,
}) => {
  await page.goto('/')
  await page.getByRole('link', { name: 'Paramètres' }).click()
  await page.getByRole('link', { name: 'Sauvegarde' }).click()
  await expect(page.getByRole('heading', { name: 'Sauvegarde', level: 2 })).toBeVisible()
  const release = await holdDatabase(page)
  await page.getByLabel('Restaurer une sauvegarde').setInputFiles('e2e/fixtures/backup.json')
  await expect(page.getByRole('button', { name: 'Exporter une sauvegarde' })).toBeDisabled()

  await page.getByRole('link', { name: 'Paramètres' }).click()
  await page.getByRole('link', { name: 'Statistiques' }).click()
  await page.getByRole('link', { name: 'Tango, accueil' }).click()
  await page.goBack()
  await release()

  await expect(page.getByRole('status')).toHaveText(
    'Sauvegarde restaurée : 1 carte, 2 révisions, 1 note, 0 session et 0 carte dans ta liste.',
  )
  await expect(page.getByRole('heading', { name: 'Sauvegarde', level: 2 })).toBeVisible()
  expect(new URL(page.url()).hash).toBe('#/backup')
})

// Reference data is loaded once (D122): the start of a session waits on the held database instead.
test.describe('while a session start waits', () => {
  function storedSessionCount(page: Page): Promise<number> {
    return page.evaluate(
      () =>
        new Promise<number>((resolve, reject) => {
          const open = indexedDB.open('tango')
          open.onerror = () => reject(open.error)
          open.onsuccess = () => {
            if (!open.result.objectStoreNames.contains('sessions')) {
              resolve(0)
              return
            }
            const request = open.result.transaction('sessions').objectStore('sessions').count()
            request.onerror = () => reject(request.error)
            request.onsuccess = () => resolve(request.result)
          }
        }),
    )
  }

  test('a session started then left for another screen does not open there (D82)', async ({
    page,
  }) => {
    await page.goto('/')
    // Held once home has counted the session (D87): only the start of the session waits.
    const review = page.getByRole('button', { name: 'Réviser (30)', exact: true })
    await expect(review).toBeVisible()
    const release = await holdDatabase(page)
    await review.click()
    await expect(review).toBeDisabled()
    await page.getByRole('link', { name: 'Paramètres' }).click()
    await release()

    await expect.poll(() => storedSessionCount(page)).toBe(1)
    await expect(page.getByRole('heading', { name: 'Paramètres', level: 2 })).toBeVisible()
    await expect(page.getByText('1 / 30', { exact: true })).toBeHidden()
    // Stored at its start (D75): home offers to resume it, and back from home still leaves.
    await page.goBack()
    await expect(page.getByRole('button', { name: 'Reprendre la session (1 / 30)' })).toBeVisible()
    await page.goBack()
    expect(page.url()).toBe('about:blank')
  })

  test('a most failed session started then left for another screen does not open there', async ({
    page,
  }) => {
    await page.goto('/')
    await page.getByRole('link', { name: 'Paramètres' }).click()
    await page.getByRole('link', { name: 'Sauvegarde' }).click()
    const failed = {
      cardKey: 'kanji:人:meaning',
      state: 'review',
      due: '2099-01-01T09:00:00.000Z',
      stability: 3,
      difficulty: 5,
      scheduledDays: 6,
      learningSteps: 0,
      reps: 4,
      lapses: 1,
      lastReview: '2026-11-29T09:00:00.000Z',
    }
    const backup = { version: 1, exportedAt: '2026-11-29T20:00:00.000Z', cards: [failed] }
    await page.getByLabel('Restaurer une sauvegarde').setInputFiles({
      name: 'tango-backup.json',
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify({ ...backup, reviews: [], notes: [] })),
    })
    await expect(page.getByRole('status')).toContainText('Sauvegarde restaurée')
    await page.getByRole('link', { name: 'Statistiques' }).click()
    await page.getByRole('link', { name: /^Les plus ratés/ }).click()
    const review = page.getByRole('button', { name: 'Réviser les plus ratés (1)' })
    await expect(review).toBeVisible()
    const release = await holdDatabase(page)
    await review.click()
    await expect(review).toBeDisabled()
    // From the browse screen, two above home: Settings opens right above home (D82).
    await page.getByRole('link', { name: 'Paramètres' }).click()
    await release()

    await expect.poll(() => storedSessionCount(page)).toBe(1)
    await expect(page.getByRole('heading', { name: 'Paramètres', level: 2 })).toBeVisible()
    await expect(page.getByText('1 / 1', { exact: true })).toBeHidden()
    // Stored at its start (D75): home offers to resume it, like a normal session (D79). Settings
    // sits right above home, and back from home leaves.
    await page.goBack()
    await expect(page.getByRole('button', { name: 'Reprendre la session (1 / 1)' })).toBeVisible()
    await page.goBack()
    expect(page.url()).toBe('about:blank')
  })
})

test('each screen and each step of a session names the tab and takes the focus (D145)', async ({
  page,
}) => {
  await page.goto('/')
  await expect(page).toHaveTitle('Accueil – Tango')
  await page.getByRole('link', { name: 'Statistiques' }).click()
  await expect(page.getByRole('heading', { name: 'Statistiques', level: 2 })).toBeFocused()
  await expect(page).toHaveTitle('Statistiques – Tango')
  await page.getByRole('link', { name: 'Tango, accueil' }).click()
  await expect(page.getByRole('heading', { name: 'Accueil', level: 2 })).toBeFocused()
  await expect(page).toHaveTitle('Accueil – Tango')

  const heading = page.getByRole('heading', { level: 2 }).first()
  await page.getByRole('button', { name: /^Réviser/ }).click()
  await expect(page).toHaveTitle('Session – Tango')
  await expect(heading).toBeFocused()
  // Self-assessed: no verdict, the item's heading.
  await page.getByRole('button', { name: 'Je ne sais pas' }).click()
  await expect(page.getByRole('button', { name: 'Suivant' })).toBeVisible()
  await expect(heading).toBeFocused()
  await page.getByRole('button', { name: 'Suivant' }).click()
  await expect(page.getByRole('button', { name: 'Pas sûr' })).toBeVisible()
  await expect(heading).toBeFocused()
  await page.getByRole('button', { name: 'Pas sûr' }).click()
  await page.locator('.choices').getByRole('button').first().click()
  // A verdict: read first, before the item.
  await expect(page.getByText(/^(Bonne|Mauvaise) réponse/u)).toBeFocused()

  // A screen that puts the focus itself keeps it: the search field.
  await page.goBack()
  await page.getByRole('link', { name: 'Recherche' }).click()
  await expect(page.getByRole('searchbox')).toBeFocused()
  await expect(page).toHaveTitle('Recherche – Tango')
})
