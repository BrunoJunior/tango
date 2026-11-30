import { expect, test, type Page } from '@playwright/test'

interface StoredSession {
  type: string
  endedAt?: Date
  score?: number
}

function storedSessions(page: Page): Promise<StoredSession[]> {
  return page.evaluate(
    () =>
      new Promise<StoredSession[]>((resolve, reject) => {
        const open = indexedDB.open('tango')
        open.onerror = () => reject(open.error)
        open.onsuccess = () => {
          const request = open.result.transaction('sessions').objectStore('sessions').getAll()
          request.onerror = () => reject(request.error)
          request.onsuccess = () => resolve(request.result as StoredSession[])
        }
      }),
  )
}

/** A card answered yesterday, due later; a one-day interval means its last rating was Again. */
function card(cardKey: string, lapses: number, stability: number, due: string, scheduledDays = 6) {
  return {
    cardKey,
    state: 'review',
    due,
    stability,
    difficulty: 5,
    scheduledDays,
    learningSteps: 0,
    reps: lapses + 3,
    lapses,
    lastReview: '2026-11-29T09:00:00.000Z',
  }
}

const BACKUP = {
  version: 1,
  exportedAt: '2026-11-29T20:00:00.000Z',
  cards: [
    card('kanji:分:meaning', 1, 8, '2026-12-05T09:00:00.000Z'), // known
    card('kanji:日:meaning', 2, 3, '2026-12-05T09:00:00.000Z'), // in progress
    card('kanji:人:meaning', 3, 3, '2026-12-05T09:00:00.000Z', 1), // seen
    card('kanji:見:meaning', 2, 10, '2026-12-05T09:00:00.000Z'), // known
    card('word:31:jp_fr', 2, 30, '2026-12-03T09:00:00.000Z'), // 見る, mastered
    card('kanji:良:meaning', 0, 10, '2026-12-05T09:00:00.000Z'), // never forgotten
  ],
  reviews: [],
  notes: [],
}

/**
 * Most lapses first; ties by due date (見る is due first), then kanji in learning order (見
 * before 日). The questions of the session follow the list.
 */
const QUESTIONS = ['人', '見る', '見', '日', '分']

// Mid-morning of study day 2026-11-30: no card is due, the 10 new words and 20 new kanji are.
const NOW = new Date(2026, 10, 30, 10, 0)

async function restore(page: Page): Promise<void> {
  await page.clock.install({ time: NOW })
  await page.goto('/')
  await page.getByRole('link', { name: 'Sauvegarde' }).click()
  await page.getByLabel('Restaurer une sauvegarde').setInputFiles({
    name: 'tango-backup-2026-11-29.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(BACKUP)),
  })
  await expect(page.getByRole('status')).toContainText('Sauvegarde restaurée')
}

async function expectQuestion(page: Page, position: number): Promise<void> {
  await expect(page.getByText(`${position} / ${QUESTIONS.length}`, { exact: true })).toBeVisible()
  await expect(page.getByRole('heading', { level: 2 })).toHaveText(QUESTIONS[position - 1] ?? '')
}

async function answerRight(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Je sais' }).click()
  await page.getByRole('button', { name: "J'avais juste" }).click()
}

test('the stats screen lists the most failed items, and their session asks only them', async ({
  context,
}) => {
  await restore(await context.newPage())
  // Opened directly, in a new tab: no home behind Stats, the end of the session still leads home.
  const page = await context.newPage()
  await page.clock.install({ time: NOW })
  await page.goto('/#/stats')

  const list = page.getByRole('region', { name: 'Les plus ratés' }).getByRole('listitem')
  await expect(list).toHaveText([
    /^人\s*être humain, personne\s*3 oublis\s*vu$/u,
    /^見みる\s*voir, regarder\s*2 oublis\s*assimilé$/u,
    /^見\s*regarder, voir, .*\s*2 oublis\s*connu$/u,
    /^日\s*jour, soleil, Japon, compteur de jours\s*2 oublis\s*en cours$/u,
    /^分\s*portion, .*\s*1 oubli\s*connu$/u,
  ])

  await page.getByRole('button', { name: 'Réviser les plus ratés (5)' }).click()
  for (let position = 1; position <= QUESTIONS.length; position++) {
    await expectQuestion(page, position)
    await answerRight(page)
  }
  await expect(page.getByText('Note : 20 / 20')).toBeVisible()
  const [session] = await storedSessions(page)
  expect(session).toMatchObject({ type: 'mostFailed', score: 20, endedAt: expect.any(Date) })

  await page.getByRole('button', { name: 'Retour à l’accueil' }).click()
  // No new item answered, no quota used: home still offers the 20 new kanji and 10 new words.
  await expect(page.getByRole('button', { name: 'Réviser (30)', exact: true })).toBeVisible()
  await page.goBack()
  expect(page.url()).toBe('about:blank')
})

test('back during a most failed session leads home, which resumes it', async ({ page }) => {
  await restore(page)
  await page.getByRole('link', { name: 'Statistiques' }).click()
  await page.getByRole('button', { name: 'Réviser les plus ratés (5)' }).click()
  await expectQuestion(page, 1)
  await page.getByRole('button', { name: 'Je ne sais pas' }).click()
  await expect(page.getByRole('button', { name: 'Suivant' })).toBeVisible()

  // The session replaced Stats: back leads home (D82), which offers to resume it (D79).
  await page.goBack()
  await page.getByRole('button', { name: 'Reprendre la session (2 / 5)' }).click()
  for (let position = 2; position <= QUESTIONS.length; position++) {
    await expectQuestion(page, position)
    await answerRight(page)
  }
  // Four L+ and one ? out of five.
  await expect(page.getByText('Note : 16 / 20')).toBeVisible()
  const [session] = await storedSessions(page)
  expect(session).toMatchObject({ type: 'mostFailed', score: 16 })

  await page.getByRole('button', { name: 'Retour à l’accueil' }).click()
  await expect(page.getByRole('button', { name: /^Réviser/ })).toBeVisible()
  await page.goBack()
  expect(page.url()).toBe('about:blank')
})

test('the stats screen says when no item was ever forgotten, without a session to start', async ({
  page,
}) => {
  await page.goto('/#/stats')
  await expect(
    page.getByRole('region', { name: 'Les plus ratés' }).getByText('Aucun élément oublié'),
  ).toBeVisible()
  await expect(page.getByRole('button', { name: /^Réviser les plus ratés/ })).toBeHidden()
})
