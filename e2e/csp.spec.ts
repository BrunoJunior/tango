import { expect, test } from '@playwright/test'

// Every screen reachable by its address; the session and search results are reached by use.
const SCREENS = [
  '/stats',
  '/stats/most-failed',
  '/stats/jlpt',
  '/stats/jlpt/日',
  '/stats/facets',
  '/stats/facets/meaning',
  '/stats/facets/meaning/kanji:日:meaning',
  '/stats/answers',
  '/stats/error-rate',
  '/scores',
  '/average',
  '/new-items',
  '/study-list',
  '/settings',
  '/backup',
]

test('no screen breaks the Content Security Policy (D146)', async ({ page }) => {
  // Chrome logs every blocked load or execution, and a directive a meta ignores, to the console.
  const violations: string[] = []
  page.on('console', (message) => {
    if (/Content Security Policy/iu.test(message.text())) violations.push(message.text())
  })

  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Accueil', level: 2 })).toBeVisible()
  // The service worker registers through the external registerSW.js.
  await page.evaluate(() => navigator.serviceWorker.ready)

  await page.getByRole('button', { name: /^Réviser/u }).click()
  await page.getByRole('button', { name: 'Je ne sais pas' }).click()
  await page.getByRole('button', { name: 'Suivant' }).click()
  await expect(page.getByText(/^2 \/ \d+$/u)).toBeVisible()

  await page.goto('/#/search')
  await page.getByRole('searchbox').fill('日')
  await page.getByRole('searchbox').press('Enter')
  await expect(page).toHaveURL(/#\/search\/results$/u)

  for (const screen of SCREENS) {
    await page.goto(`/#${screen}`)
    await expect(page.getByRole('heading', { level: 2 }).first()).toBeVisible()
  }
  // The last screen is the backup one: its gzip export downloads through a blob: link.
  await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Exporter une sauvegarde' }).click(),
  ])

  expect(violations).toEqual([])
})
