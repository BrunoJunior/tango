import { expect, test } from '@playwright/test'

test('answered kanji are saved and left out of the next session of the day', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Commencer' }).click()

  const kanji = page.getByRole('heading', { level: 2 })
  await expect(kanji).toHaveText(/^.$/u)
  const first = await kanji.textContent()

  await page.getByRole('button', { name: 'Je ne sais pas' }).click()
  await expect(page.getByText('Traits')).toBeVisible()
  await page.getByRole('button', { name: 'Suivant' }).click()

  await expect(kanji).not.toHaveText(first ?? '')
  const second = await kanji.textContent()
  await page.getByRole('textbox', { name: 'Sens (facultatif)' }).fill('dire')
  await page.getByRole('button', { name: 'Je sais' }).click()
  await expect(page.getByText('Ta réponse')).toBeVisible()
  await page.getByRole('button', { name: "J'avais juste" }).click()

  await expect(kanji).not.toHaveText(second ?? '')
  const third = await kanji.textContent()

  // Only IndexedDB survives the reload: the new session must skip the two answered kanji.
  await page.reload()
  await page.getByRole('button', { name: 'Commencer' }).click()
  await expect(kanji).toHaveText(third ?? '')
  await expect(page.getByText('1 / 20')).toBeVisible()
})
