import { readdirSync } from 'node:fs'
import { expect, test } from '@playwright/test'
import { parseKanjiList, parseWords } from '../src/infrastructure/reference-format.ts'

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

  // Reference data is precached too (#3); the app loads it from #5 on. Hashed names (D122), read
  // here: the build only exists once the tests run.
  const assets = readdirSync('dist/assets')
  const dataFiles = ['kanji', 'words'].map(
    (name) =>
      `assets/${assets.find((file) => file.startsWith(`${name}-`) && file.endsWith('.json'))}`,
  )
  const [kanjiData, wordsData] = await page.evaluate(
    (paths) => Promise.all(paths.map(async (path): Promise<unknown> => (await fetch(path)).json())),
    dataFiles,
  )
  const kanji = parseKanjiList(kanjiData)
  const words = parseWords(wordsData, new Set(kanji.map(({ character }) => character)))
  expect([kanji.length, words.length]).toEqual([2136, 2000])

  // Hash routes: a screen reloads from the same precached index.html (D81).
  await page.getByRole('link', { name: 'Paramètres' }).click()
  await page.getByRole('link', { name: 'Sauvegarde' }).click()
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Sauvegarde', level: 2 })).toBeVisible()
})
