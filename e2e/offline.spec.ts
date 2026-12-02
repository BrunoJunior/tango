import { expect, test } from '@playwright/test'

test('app and its screens still render offline once the service worker controls the page', async ({
  page,
  context,
}) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Tango' })).toBeVisible()

  await page.evaluate(() => navigator.serviceWorker.ready)
  // Without clientsClaim the first page stays uncontrolled; the next navigation is.
  await page.reload()
  expect(await page.evaluate(() => navigator.serviceWorker.controller !== null)).toBe(true)

  await context.setOffline(true)
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Tango' })).toBeVisible()

  // Reference data is precached too (#3); the app loads it from #5 on.
  const counts = await page.evaluate(() =>
    Promise.all(
      ['data/kanji.json', 'data/words.json'].map(async (path) => {
        const data: unknown = await (await fetch(path)).json()
        return Array.isArray(data) ? data.length : 0
      }),
    ),
  )
  expect(counts).toEqual([2136, 2000])

  // Hash routes: a screen reloads from the same precached index.html (D81).
  await page.getByRole('link', { name: 'Paramètres' }).click()
  await page.getByRole('link', { name: 'Sauvegarde' }).click()
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Sauvegarde', level: 2 })).toBeVisible()
})
