import { expect, test } from '@playwright/test'

// page.goBack() stands in for the Android back button: both pop the browser history.

test('back from a header screen returns to the previous screen, then home', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('link', { name: 'Sauvegarde' }).click()
  await expect(page.getByRole('heading', { name: 'Sauvegarde' })).toBeVisible()
  await page.getByRole('link', { name: 'Paramètres' }).click()
  await expect(page.getByRole('heading', { name: 'Paramètres' })).toBeVisible()

  await page.goBack()
  await expect(page.getByRole('heading', { name: 'Sauvegarde' })).toBeVisible()
  await page.goBack()
  await expect(page.getByRole('button', { name: 'Commencer' })).toBeVisible()
})

test('back during a session returns home, which offers to resume it', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Commencer' }).click()
  await expect(page.getByText('1 / 30', { exact: true })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Sauvegarde' })).toBeHidden()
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
