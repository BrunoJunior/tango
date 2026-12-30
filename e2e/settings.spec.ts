import { execSync } from 'node:child_process'
import { expect, test, type Page } from '@playwright/test'

// getByLabel matches part of the label, which ends with the bounds: « (10 à 200) ». The new
// items labels have none, their tile title gives them (D118): matched exactly.
function sessionSizeInput(page: Page) {
  return page.getByLabel('Taille maximale de session')
}

async function openSettingsScreen(page: Page): Promise<void> {
  await page.getByRole('link', { name: 'Paramètres' }).click()
  await expect(page.getByRole('heading', { name: 'Paramètres' })).toBeVisible()
}

async function saveSettings(page: Page, values: Record<string, string>): Promise<void> {
  for (const [label, value] of Object.entries(values)) {
    await page.getByLabel(label).fill(value)
  }
  await page.getByRole('button', { name: 'Enregistrer' }).click()
  await expect(page.getByRole('status')).toHaveText('Paramètres enregistrés.')
}

// Background of the screen in each theme (--color-surface, D105).
const LIGHT_BACKGROUND = 'rgb(242, 246, 252)'
const DARK_BACKGROUND = 'rgb(15, 20, 32)'

/** The colour of the browser bar: that of the theme-color meta whose media applies. */
function browserBarColour(page: Page): Promise<string | undefined> {
  return page.evaluate(
    () =>
      [...document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')].find(
        (meta) => matchMedia(meta.media).matches,
      )?.content,
  )
}

async function saveTheme(page: Page, label: string): Promise<void> {
  await page.getByLabel(label).check()
  await saveSettings(page, {})
}

async function openBackupScreen(page: Page): Promise<void> {
  await page.getByRole('link', { name: 'Paramètres' }).click()
  await page.getByRole('link', { name: 'Sauvegarde' }).click()
  await expect(page.getByRole('heading', { name: 'Sauvegarde', level: 2 })).toBeVisible()
}

test('the next session and the home button follow the maximum session size', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('button', { name: 'Réviser (30)', exact: true })).toBeVisible()
  await openSettingsScreen(page)
  await expect(page.getByLabel('Kanji', { exact: true })).toHaveValue('20')
  await expect(page.getByLabel('Vocabulaire Jp - Fr', { exact: true })).toHaveValue('10')
  await expect(page.getByLabel('Vocabulaire Fr - Jp', { exact: true })).toHaveValue('10')
  await expect(page.getByLabel('Lectures', { exact: true })).toHaveValue('10')
  await expect(sessionSizeInput(page)).toHaveValue('50')
  await expect(page.getByLabel('Rétention cible')).toHaveValue('90')

  await saveSettings(page, { 'Taille maximale de session': '12' })
  // Never disabled while saving: the focus stays on it (D145).
  await expect(page.getByRole('button', { name: 'Enregistrer' })).toBeFocused()
  // Edited again: the confirmation must not vouch for an unsaved value.
  await page.getByLabel('Vocabulaire Jp - Fr').fill('8')
  await expect(page.getByRole('status')).toBeEmpty()
  await page.getByRole('link', { name: 'Tango, accueil' }).click()

  // 20 new kanji and 10 new words on offer, 12 questions (D87).
  await page.getByRole('button', { name: 'Réviser (12 / 30)', exact: true }).click()
  await expect(page.getByText('1 / 12', { exact: true })).toBeVisible()
})

test('Settings shows the short SHA of the built commit', async ({ page }) => {
  // The build under test comes from the same checkout (D136).
  const sha = execSync('git rev-parse --short HEAD').toString().trim()
  await page.goto('/#/settings')
  await expect(page.getByText(`Version ${sha}`, { exact: true })).toBeVisible()
})

test('each setting sits in its group', async ({ page }) => {
  await page.goto('/#/settings')
  const groups = {
    'Nouveautés par jour (0 à 100)': [
      'Kanji',
      'Vocabulaire Jp - Fr',
      'Vocabulaire Fr - Jp',
      'Lectures',
    ],
    Révisions: [
      'Taille maximale de session (10 à 200)',
      'Révisions par jour (100 à 500)',
      'Rétention cible (70 à 97 %)',
    ],
  }
  for (const [name, labels] of Object.entries(groups)) {
    const group = page.getByRole('group', { name })
    await expect(group.getByRole('heading', { name, level: 3 })).toBeVisible()
    const fields = group.getByRole('spinbutton')
    await expect(fields).toHaveCount(labels.length)
    // In screen order, named exactly: the new items fields have no bounds of their own (D118).
    for (const [index, label] of labels.entries()) {
      await expect(fields.nth(index)).toHaveAccessibleName(label)
    }
  }
  const theme = page.getByRole('group', { name: 'Thème' })
  await expect(theme.getByRole('heading', { name: 'Thème', level: 3 })).toBeVisible()
  await expect(theme.getByRole('radio')).toHaveCount(3)
  await expect(theme.getByLabel('Système')).toBeVisible()
})

test('an out-of-bounds setting is refused with its reason, and nothing is saved', async ({
  page,
}) => {
  await page.goto('/#/settings')
  await page.evaluate(() => {
    // Starts empty: no alert yet.
    const texts: string[] = ['']
    Object.assign(window, { alertTexts: texts })
    new MutationObserver(() => {
      const text = document.querySelector('[role="alert"]')?.textContent ?? ''
      if (texts.at(-1) !== text) texts.push(text)
    }).observe(document.body, { childList: true, subtree: true, characterData: true })
  })
  await sessionSizeInput(page).fill('5')
  await page.getByRole('button', { name: 'Enregistrer' }).click()

  const message =
    'Taille maximale de session : nombre entier de 10 à 200 attendu. Rien n’a été enregistré.'
  await expect(page.getByRole('alert')).toHaveText(message)
  // Saved again: the alert empties before the same text comes back, so it is announced (D145).
  await page.getByRole('button', { name: 'Enregistrer' }).click()
  await expect
    .poll(() => page.evaluate(() => (window as unknown as { alertTexts: string[] }).alertTexts))
    .toEqual(['', message, '', message])
  // The faulty field is marked, described by the message and focused.
  await expect(sessionSizeInput(page)).toBeFocused()
  await expect(sessionSizeInput(page)).toHaveAttribute('aria-invalid', 'true')
  await expect(sessionSizeInput(page)).toHaveAccessibleDescription(message)
  await expect(page.getByLabel('Rétention cible (70 à 97 %)')).not.toHaveAttribute('aria-invalid')
  await sessionSizeInput(page).fill('20')
  await expect(sessionSizeInput(page)).not.toHaveAttribute('aria-invalid')
  await page.reload()
  await expect(sessionSizeInput(page)).toHaveValue('50')
})

test('a refused first field shows its reason on screen on a phone', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 })
  await page.goto('/#/settings')
  const field = page.getByLabel('Kanji', { exact: true })
  await field.fill('500')
  await page.getByRole('button', { name: 'Enregistrer' }).click()

  // The button is far below the field: the reason must follow the field, not the button.
  await expect(field).toBeFocused()
  await expect(field).toBeInViewport()
  await expect(page.getByRole('alert')).toHaveText(
    'Kanji (nouveautés par jour) : nombre entier de 0 à 100 attendu. Rien n’a été enregistré.',
  )
  await expect(page.getByRole('alert')).toBeInViewport({ ratio: 1 })
})

test('the chosen theme wins over the phone’s and survives a reload', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' })
  await page.goto('/#/settings')
  await expect(page.getByLabel('Système')).toBeChecked()
  await expect(page.locator('html')).toHaveCSS('background-color', LIGHT_BACKGROUND)

  await saveTheme(page, 'Sombre')
  await expect(page.locator('html')).toHaveCSS('background-color', DARK_BACKGROUND)
  expect(await browserBarColour(page)).toBe('#0f1420')
  await page.reload()
  await expect(page.getByLabel('Sombre')).toBeChecked()
  await expect(page.locator('html')).toHaveCSS('background-color', DARK_BACKGROUND)
  expect(await browserBarColour(page)).toBe('#0f1420')

  await page.emulateMedia({ colorScheme: 'dark' })
  await saveTheme(page, 'Clair')
  await expect(page.locator('html')).toHaveCSS('background-color', LIGHT_BACKGROUND)
  expect(await browserBarColour(page)).toBe('#f2f6fc')
  // Back to the phone's theme, dark by now.
  await saveTheme(page, 'Système')
  await expect(page.locator('html')).toHaveCSS('background-color', DARK_BACKGROUND)
  expect(await browserBarColour(page)).toBe('#0f1420')
})

test('the settings survive a backup export and restore', async ({
  page,
  browser,
  baseURL,
}, testInfo) => {
  await page.goto('/#/settings')
  await page.getByLabel('Sombre').check()
  await saveSettings(page, {
    'Vocabulaire Fr - Jp': '7',
    Lectures: '6',
    'Taille maximale de session': '12',
    'Révisions par jour': '300',
    'Rétention cible': '85',
  })
  await openBackupScreen(page)
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Exporter une sauvegarde' }).click(),
  ])
  const backupPath = testInfo.outputPath(download.suggestedFilename())
  await download.saveAs(backupPath)

  // A fresh browser profile, as on a reset phone.
  const freshContext = await browser.newContext({ baseURL })
  const freshPage = await freshContext.newPage()
  await freshPage.goto('/#/backup')
  await freshPage.getByLabel('Restaurer une sauvegarde').setInputFiles(backupPath)
  await expect(freshPage.getByRole('status')).toHaveText(
    'Sauvegarde restaurée : 0 carte, 0 révision, 0 note, 0 session, 0 carte dans ta liste et les paramètres.',
  )
  await openSettingsScreen(freshPage)

  await expect(freshPage.getByLabel('Vocabulaire Fr - Jp')).toHaveValue('7')
  await expect(freshPage.getByLabel('Lectures')).toHaveValue('6')
  await expect(sessionSizeInput(freshPage)).toHaveValue('12')
  await expect(freshPage.getByLabel('Révisions par jour')).toHaveValue('300')
  await expect(freshPage.getByLabel('Rétention cible')).toHaveValue('85')
  await expect(freshPage.getByLabel('Sombre')).toBeChecked()
  await expect(freshPage.locator('html')).toHaveCSS('background-color', DARK_BACKGROUND)
  await freshContext.close()
})

test('a backup from before the settings keeps the current ones', async ({ page }) => {
  await page.goto('/#/settings')
  await saveSettings(page, { 'Taille maximale de session': '12' })
  await openBackupScreen(page)

  // A version 1 file, without settings (D91).
  await page.getByLabel('Restaurer une sauvegarde').setInputFiles('e2e/fixtures/backup.json')
  await expect(page.getByRole('status')).toHaveText(
    'Sauvegarde restaurée : 1 carte, 2 révisions, 1 note, 0 session et 0 carte dans ta liste.',
  )
  await openSettingsScreen(page)

  await expect(sessionSizeInput(page)).toHaveValue('12')
})

test('a version 4 backup restores its settings and keeps the current fr_jp quota', async ({
  page,
}) => {
  await page.goto('/#/settings')
  await saveSettings(page, { 'Vocabulaire Fr - Jp': '4' })
  await openBackupScreen(page)

  // Exported before the fr_jp quota (D104).
  const versionFour = {
    version: 4,
    exportedAt: '2026-11-29T20:00:00.000Z',
    cards: [],
    reviews: [],
    notes: [],
    sessions: [],
    settings: {
      dailyNewKanji: 20,
      dailyNewWords: 10,
      maxSessionQuestions: 12,
      targetRetention: 90,
    },
  }
  await page.getByLabel('Restaurer une sauvegarde').setInputFiles({
    name: 'tango-backup-2026-11-29.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(versionFour)),
  })
  await expect(page.getByRole('status')).toHaveText(
    'Sauvegarde restaurée : 0 carte, 0 révision, 0 note, 0 session, 0 carte dans ta liste et les paramètres.',
  )
  await openSettingsScreen(page)

  await expect(sessionSizeInput(page)).toHaveValue('12')
  await expect(page.getByLabel('Vocabulaire Fr - Jp')).toHaveValue('4')
})

test('a version 6 backup restores its settings and keeps the current reading quota and limit', async ({
  page,
}) => {
  await page.goto('/#/settings')
  await saveSettings(page, { Lectures: '3', 'Révisions par jour': '250' })
  await openBackupScreen(page)

  // Exported before the reading quota (D117) and the daily review limit (D127).
  const versionSix = {
    version: 6,
    exportedAt: '2026-11-29T20:00:00.000Z',
    cards: [],
    reviews: [],
    notes: [],
    sessions: [],
    settings: {
      dailyNewKanji: 20,
      dailyNewWords: 10,
      dailyNewFrJp: 10,
      maxSessionQuestions: 12,
      targetRetention: 90,
      theme: 'system',
    },
  }
  await page.getByLabel('Restaurer une sauvegarde').setInputFiles({
    name: 'tango-backup-2026-11-29.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(versionSix)),
  })
  await expect(page.getByRole('status')).toHaveText(
    'Sauvegarde restaurée : 0 carte, 0 révision, 0 note, 0 session, 0 carte dans ta liste et les paramètres.',
  )
  await openSettingsScreen(page)

  await expect(sessionSizeInput(page)).toHaveValue('12')
  await expect(page.getByLabel('Lectures')).toHaveValue('3')
  await expect(page.getByLabel('Révisions par jour')).toHaveValue('250')
})
