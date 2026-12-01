import { expect, test, type Page } from '@playwright/test'

/** A jp_fr card known (stability of 7 days or more), due long after the test day. */
function knownWordCard(rank: number, fields: Record<string, string> = {}) {
  return {
    cardKey: `word:${rank}:jp_fr`,
    state: 'review',
    due: '2026-12-20T09:00:00.000Z',
    stability: 10,
    difficulty: 5,
    scheduledDays: 10,
    learningSteps: 0,
    reps: 4,
    lapses: 0,
    lastReview: '2026-11-20T09:00:00.000Z',
    lastRating: 'Good',
    ...fields,
  }
}

function knownWordCards(count: number) {
  return Array.from({ length: count }, (_, index) => knownWordCard(index + 1))
}

/** No new kanji or word: with known words only, the session holds only the new fr_jp items. */
function backup(cards: readonly object[]) {
  return {
    version: 5,
    exportedAt: '2026-11-29T20:00:00.000Z',
    cards,
    reviews: [],
    notes: [],
    sessions: [],
    settings: {
      dailyNewKanji: 0,
      dailyNewWords: 0,
      dailyNewFrJp: 10,
      maxSessionQuestions: 50,
      targetRetention: 90,
    },
  }
}

async function restore(page: Page, cards: readonly object[]): Promise<void> {
  await page.clock.install({ time: new Date(2026, 10, 30, 10, 0) })
  await page.goto('/#/backup')
  await page.getByLabel('Restaurer une sauvegarde').setInputFiles({
    name: 'tango-backup-2026-11-29.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(backup(cards))),
  })
  await expect(page.getByRole('status')).toContainText('Sauvegarde restaurée')
  await page.getByRole('link', { name: 'Tango, accueil' }).click()
}

function storedCardKeys(page: Page): Promise<string[]> {
  return page.evaluate(
    () =>
      new Promise<string[]>((resolve, reject) => {
        const open = indexedDB.open('tango')
        open.onerror = () => reject(open.error)
        open.onsuccess = () => {
          const request = open.result.transaction('cards').objectStore('cards').getAllKeys()
          request.onerror = () => reject(request.error)
          request.onsuccess = () => resolve(request.result as string[])
        }
      }),
  )
}

test('known words get their fr_jp question, at most the daily fr_jp quota', async ({ page }) => {
  await restore(page, knownWordCards(15))

  // 15 eligible words, a quota of 10: the home count is the session size (D87).
  await page.getByRole('button', { name: 'Réviser (10)', exact: true }).click()
  await expect(page.getByText('1 / 10', { exact: true })).toBeVisible()
  await expect(page.getByText('Question du français vers le japonais')).toBeAttached()
})

test('the fr_jp quota follows the settings', async ({ page }) => {
  await restore(page, knownWordCards(15))
  await page.getByRole('link', { name: 'Paramètres' }).click()
  await expect(page.getByLabel('Nouveaux mots français → japonais par jour')).toHaveValue('10')
  await page.getByLabel('Nouveaux mots français → japonais par jour').fill('3')
  await page.getByRole('button', { name: 'Enregistrer' }).click()
  await expect(page.getByRole('status')).toHaveText('Paramètres enregistrés.')
  await page.getByRole('link', { name: 'Tango, accueil' }).click()

  await expect(page.getByRole('button', { name: 'Réviser (3)', exact: true })).toBeVisible()
})

test('a word with both cards due is asked in the facet reviewed least recently, in turns', async ({
  page,
}) => {
  // 子供 (rank 224, « enfant »): its new fr_jp item on day 1.
  await restore(page, [knownWordCard(224)])
  await page.getByRole('button', { name: 'Réviser (1)', exact: true }).click()
  await expect(page.getByRole('heading', { level: 2 })).toHaveText('enfant')
  await answerDontKnow(page)
  expect((await storedCardKeys(page)).sort()).toEqual(['word:224:fr_jp', 'word:224:jp_fr'])

  // Both cards due: the jp_fr one, reviewed on 20 November, before the fr_jp one (D103).
  await page.clock.setSystemTime(new Date(2026, 11, 21, 10, 0))
  await page.goto('/')
  await page.getByRole('button', { name: 'Réviser (1)', exact: true }).click()
  // Home and its score tile gone first: its h2 would match too (D109).
  await expect(page.getByText('1 / 1', { exact: true })).toBeVisible()
  await expect(page.getByRole('heading', { level: 2 })).toHaveText('子供')
  await answerDontKnow(page)

  // Next study day, both due again: the other facet's turn.
  await page.clock.setSystemTime(new Date(2026, 11, 22, 10, 0))
  await page.goto('/')
  await page.getByRole('button', { name: 'Réviser (1)', exact: true }).click()
  await expect(page.getByText('1 / 1', { exact: true })).toBeVisible()
  await expect(page.getByRole('heading', { level: 2 })).toHaveText('enfant')
  await expect(page.getByText('Question du français vers le japonais')).toBeAttached()
})

test('the other facet of a word waits for the next study day, not the next session', async ({
  page,
}) => {
  // 子供 (rank 224): both cards due, the jp_fr one reviewed least recently (D103).
  await restore(page, [
    knownWordCard(224, { due: '2026-11-21T09:00:00.000Z' }),
    knownWordCard(224, {
      cardKey: 'word:224:fr_jp',
      due: '2026-11-27T09:00:00.000Z',
      lastReview: '2026-11-25T09:00:00.000Z',
    }),
  ])
  await page.getByRole('button', { name: 'Réviser (1)', exact: true }).click()
  await expect(page.getByText('1 / 1', { exact: true })).toBeVisible()
  await expect(page.getByRole('heading', { level: 2 })).toHaveText('子供')
  await answerDontKnow(page)

  // Same study day, even late at night: the fr_jp card, still due, is not offered (D116).
  await page.clock.setSystemTime(new Date(2026, 11, 1, 3, 30))
  await page.goto('/')
  await expect(page.getByRole('status')).toHaveText(/Rien à réviser/)
  await expect(page.getByRole('button', { name: 'Réviser', exact: true })).toBeDisabled()

  // Next study day: the fr_jp card is asked.
  await page.clock.setSystemTime(new Date(2026, 11, 1, 10, 0))
  await page.goto('/')
  await page.getByRole('button', { name: 'Réviser (1)', exact: true }).click()
  await expect(page.getByText('1 / 1', { exact: true })).toBeVisible()
  await expect(page.getByRole('heading', { level: 2 })).toHaveText('enfant')
  await expect(page.getByText('Question du français vers le japonais')).toBeAttached()
})

async function answerDontKnow(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Je ne sais pas' }).click()
  await page.getByRole('button', { name: 'Suivant' }).click()
  await expect(page.getByText('Session terminée.')).toBeVisible()
}
