import { readFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'

/** Kanji per JLPT level (`null`: without a level), from the reference data the app loads. */
const kanji = JSON.parse(readFileSync('public/data/kanji.json', 'utf8')) as {
  jlpt: string | null
}[]
function total(level: string | null): number {
  return kanji.filter((entry) => entry.jlpt === level).length
}

/** A meaning card of a kanji, or a word card; a one-day interval means its last rating was Again. */
function card(cardKey: string, stability: number, scheduledDays = 6) {
  return {
    cardKey,
    state: 'review',
    due: '2026-12-05T09:00:00.000Z',
    stability,
    difficulty: 5,
    scheduledDays,
    learningSteps: 0,
    reps: 3,
    lapses: 0,
    lastReview: '2026-11-29T09:00:00.000Z',
  }
}

const BACKUP = {
  version: 1,
  exportedAt: '2026-11-29T20:00:00.000Z',
  cards: [
    card('kanji:人:meaning', 10), // N5, known
    card('kanji:見:meaning', 30), // N5, mastered
    card('kanji:日:meaning', 3), // N5, in progress
    card('kanji:分:meaning', 8), // no level, known
    card('kanji:的:meaning', 25, 1), // no level, seen: last rating Again
    card('word:1:jp_fr', 30), // words have no JLPT level
  ],
  reviews: [],
  notes: [],
}

test('the stats screen shows the JLPT completion of the kanji, back leads home', async ({
  page,
}) => {
  await page.goto('/')
  await page.getByRole('link', { name: 'Sauvegarde' }).click()
  await page.getByLabel('Restaurer une sauvegarde').setInputFiles({
    name: 'tango-backup-2026-11-29.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(BACKUP)),
  })
  await expect(page.getByRole('status')).toContainText('Sauvegarde restaurée')

  await page.getByRole('link', { name: 'Statistiques' }).click()
  await expect(page.getByRole('heading', { name: 'Statistiques', level: 2 })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Complétion JLPT', level: 3 })).toBeVisible()
  const rows = page.getByRole('region', { name: 'Complétion JLPT' }).getByRole('listitem')
  await expect(rows).toHaveText([
    new RegExp(`^N5\\s*2 / ${total('N5')} \\(`),
    new RegExp(`^N4\\s*0 / ${total('N4')} \\(0\\s%\\)$`),
    new RegExp(`^N3\\s*0 / ${total('N3')} \\(`),
    new RegExp(`^N2\\s*0 / ${total('N2')} \\(`),
    new RegExp(`^N1\\s*0 / ${total('N1')} \\(`),
    // Over 100 kanji without a level: one completed is under 1 %.
    new RegExp(`^Hors JLPT\\s*1 / ${total(null)} \\(<\\s1\\s%\\)$`),
  ])
  const n5 = page.getByRole('progressbar', { name: 'N5' })
  await expect(n5).toHaveAttribute('value', '2')
  await expect(n5).toHaveAttribute('max', String(total('N5')))

  // Opened from another header screen, it replaced it: back leads home (D82).
  await page.goBack()
  await expect(page.getByRole('button', { name: /^Réviser/ })).toBeVisible()
})

/** One answer on 人, at a local time. */
function review(answeredAt: Date, path: string, rating: string) {
  return {
    cardKey: 'kanji:人:meaning',
    sessionId: 's1',
    answeredAt: answeredAt.toISOString(),
    path,
    rating,
  }
}

test('the daily charts show the answers and the error rate of the last 30 study days', async ({
  page,
}) => {
  // Mid-morning of study day 2026-11-30: the charts run from 1 to 30 November.
  await page.clock.install({ time: new Date(2026, 10, 30, 10, 0) })
  await page.goto('/')
  await page.getByRole('link', { name: 'Sauvegarde' }).click()
  await page.getByLabel('Restaurer une sauvegarde').setInputFiles({
    name: 'tango-backup-2026-11-30.json',
    mimeType: 'application/json',
    buffer: Buffer.from(
      JSON.stringify({
        ...BACKUP,
        reviews: [
          review(new Date(2026, 9, 31, 9, 0), 'L+', 'Good'), // before the window
          review(new Date(2026, 10, 1, 10, 0), 'Q+', 'Hard'),
          review(new Date(2026, 10, 1, 10, 1), 'Q-', 'Again'),
          review(new Date(2026, 10, 28, 3, 30), 'L-', 'Again'), // before 4 a.m.: 27 November
          ...Array.from({ length: 4 }, () => review(new Date(2026, 10, 28, 9, 0), 'L+', 'Good')),
          review(new Date(2026, 10, 30, 9, 0), 'L+', 'Good'),
          review(new Date(2026, 10, 30, 9, 1), 'L-', 'Again'),
          review(new Date(2026, 10, 30, 9, 2), '?', 'Again'),
        ],
      }),
    ),
  })
  await expect(page.getByRole('status')).toContainText('Sauvegarde restaurée')
  await page.getByRole('link', { name: 'Statistiques' }).click()

  // A bar, or a stub for 0, on each of the 30 days; the values are in the table.
  const answers = page.getByRole('region', { name: 'Réponses par jour' })
  await expect(answers.locator('svg rect')).toHaveCount(30)
  await answers.getByText('Voir les valeurs').click()
  const answerRows = answers.getByRole('row')
  await expect(answerRows).toHaveCount(31)
  await expect(answerRows.nth(1)).toHaveText(/^dim\. 1 nov\.\s*2$/)
  await expect(answerRows.filter({ hasText: '27 nov.' })).toHaveText(/1$/)
  await expect(answerRows.filter({ hasText: '28 nov.' })).toHaveText(/4$/)
  await expect(answerRows.filter({ hasText: '29 nov.' })).toHaveText(/0$/)
  await expect(answerRows.last()).toHaveText(/^lun\. 30 nov\.\s*3$/)

  // No bar on a day without answers: 1, 27, 28 and 30 November only.
  const errors = page.getByRole('region', { name: 'Taux d’erreur par jour' })
  await expect(errors.locator('svg rect')).toHaveCount(4)
  await errors.getByText('Voir les valeurs').click()
  const errorRows = errors.getByRole('row')
  await expect(errorRows.nth(1)).toHaveText(/1 nov\.\s*50\s%\s\(1 \/ 2\)$/)
  await expect(errorRows.filter({ hasText: '28 nov.' })).toHaveText(/0\s%\s\(0 \/ 4\)$/)
  await expect(errorRows.filter({ hasText: '29 nov.' })).toHaveText(/aucune réponse$/)
  await expect(errorRows.last()).toHaveText(/30 nov\.\s*67\s%\s\(2 \/ 3\)$/)
})
