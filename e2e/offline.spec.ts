import { expect, test } from '@playwright/test'

test('app still renders offline once the service worker controls the page', async ({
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
})
