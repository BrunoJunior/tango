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
function card(
  cardKey: string,
  [lapses, reps]: readonly [number, number],
  stability: number,
  due: string,
  scheduledDays = 6,
) {
  return {
    cardKey,
    state: 'review',
    due,
    stability,
    difficulty: 5,
    scheduledDays,
    learningSteps: 0,
    reps,
    lapses,
    lastReview: '2026-11-29T09:00:00.000Z',
  }
}

const BACKUP = {
  version: 1,
  exportedAt: '2026-11-29T20:00:00.000Z',
  cards: [
    card('kanji:分:meaning', [1, 2], 8, '2026-12-05T09:00:00.000Z'), // known
    card('kanji:日:meaning', [2, 7], 3, '2026-12-05T09:00:00.000Z'), // in progress
    card('kanji:人:meaning', [3, 4], 3, '2026-12-05T09:00:00.000Z', 1), // seen
    card('kanji:見:meaning', [2, 4], 10, '2026-12-05T09:00:00.000Z'), // known
    card('word:31:jp_fr', [2, 4], 30, '2026-12-03T09:00:00.000Z'), // 見る, mastered
    card('kanji:良:meaning', [0, 3], 10, '2026-12-05T09:00:00.000Z'), // never forgotten
  ],
  // 人 answered in Tango: two right (L+, Q+) of four; the other cards were imported (D139).
  reviews: (['L+', 'Q+', 'L-', '?'] as const).map((path, minute) => ({
    cardKey: 'kanji:人:meaning',
    sessionId: 'session-1',
    answeredAt: `2026-11-29T09:0${minute}:00.000Z`,
    path,
    rating: { 'L+': 'Good', 'Q+': 'Hard', 'L-': 'Again', '?': 'Again' }[path],
  })),
  notes: [],
}

/**
 * Highest lapse rate first: 分 (1 / 2) before 日 (2 / 7) despite fewer lapses. Ties by lapse count
 * (見る and 見 before 分), then by due date (見る is due first). The questions of the session
 * follow the list.
 */
const QUESTIONS = ['人', '見る', '見', '分', '日']

// Mid-morning of study day 2026-11-30: no card is due; on offer, the 20 new kanji, the 10 new
// words and 見る from French to Japanese, mastered from Japanese to French (D102).
const NOW = new Date(2026, 10, 30, 10, 0)

async function restore(page: Page): Promise<void> {
  await page.clock.install({ time: NOW })
  await page.goto('/')
  await page.getByRole('link', { name: 'Paramètres' }).click()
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
  await expect(page.getByRole('heading', { level: 2 }).first()).toHaveText(
    QUESTIONS[position - 1] ?? '',
  )
}

async function answerAllRight(page: Page, from: number): Promise<void> {
  for (let position = from; position <= QUESTIONS.length; position++) {
    await expectQuestion(page, position)
    await page.getByRole('button', { name: 'Je sais' }).click()
    await page.getByRole('button', { name: "J'avais juste" }).click()
  }
}

function tile(page: Page) {
  return page.getByRole('link', { name: /^Les plus ratés/ })
}

/** The cards of the browse screen, one per most failed item. */
function cards(page: Page) {
  return page.getByRole('region', { name: 'Éléments, du plus oublié au moins oublié' })
}

test('the most failed items are browsed one card at a time, and their session asks only them', async ({
  context,
}) => {
  await restore(await context.newPage())
  // Opened directly, in a new tab: nothing behind Stats, the end of the session still leads home.
  const page = await context.newPage()
  await page.clock.install({ time: NOW })
  await page.goto('/#/stats')
  await expect(tile(page)).toHaveAccessibleName('Les plus ratés 5 éléments')
  await tile(page).click()

  const strip = cards(page)
  const card = (index: number) => strip.locator(':scope > div').nth(index)
  /**
   * The strip shows exactly this card: its edges are those of the strip. Not toBeInViewport: the
   * card is taller than the 720 px window, so its ratio depended on the page's vertical scroll.
   */
  const expectShown = (index: number) =>
    expect
      .poll(() =>
        strip.evaluate((element, index) => {
          const shown = element.children[index]?.getBoundingClientRect()
          const box = element.getBoundingClientRect()
          return shown && [Math.round(shown.left - box.left), Math.round(shown.right - box.right)]
        }, index),
      )
      .toEqual([0, 0])
  // Only the card in view and its neighbours are drawn, and only the one in view is reachable
  // (D122). As in the correction, a word shows its furigana.
  await expect(strip.getByRole('heading', { level: 3 })).toHaveText(['人', '見みる'])
  await expect(card(2)).toBeEmpty()
  await expect(card(0)).not.toHaveAttribute('inert')
  await expect(card(1)).toHaveAttribute('inert')
  await expect(card(0)).toContainText('Kanji')
  // The ribbon takes the colour of the facet: the kanji meaning, then jp_fr for 見る (D125).
  await expect(card(0).getByText('Kanji', { exact: true })).toHaveCSS(
    'background-color',
    'rgb(225, 29, 72)',
  )
  await expect(card(0)).toContainText(/Sens\s*être humain, personne/u)
  // Its next review and its success, from its answers in Tango (D139).
  await expect(card(0)).toContainText(
    /À revoir\s*sam\. 5 déc\. 2026\s*Réussite\s*50\s% \(2 \/ 4\)\s*Taux d’oubli\s*75\s% \(3 \/ 4\)\s*Statut\s*vu/u,
  )
  await expect(card(1)).toContainText('Vocabulaire')
  await expect(card(1).getByText('Vocabulaire', { exact: true })).toHaveCSS(
    'background-color',
    'rgb(67, 56, 202)',
  )
  // Imported, without an answer in Tango: its next review alone.
  await expect(card(1)).toContainText(
    /À revoir\s*jeu\. 3 déc\. 2026\s*Taux d’oubli\s*50\s% \(2 \/ 4\)\s*Statut\s*assimilé/u,
  )
  await expect(card(1)).not.toContainText('Réussite')

  await expect(page.getByText('Fiche 1 sur 5', { exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Précédent' })).toBeDisabled()
  await page.getByRole('button', { name: 'Suivant' }).click()
  await expect(page.getByText('Fiche 2 sur 5', { exact: true })).toBeVisible()
  await expectShown(1)
  await expect(card(2).getByRole('heading', { level: 3 })).toHaveText('見')
  await expect(card(2)).toContainText(/Taux d’oubli\s*50\s% \(2 \/ 4\)\s*Statut\s*connu/u)
  await page.getByRole('button', { name: 'Précédent' }).click()
  await expect(page.getByText('Fiche 1 sur 5', { exact: true })).toBeVisible()
  // A swipe scrolls the strip: the position follows the card in view.
  await strip.evaluate((element) => element.scrollTo({ left: element.clientWidth * 4 }))
  await expect(page.getByText('Fiche 5 sur 5', { exact: true })).toBeVisible()
  await expectShown(4)
  await expect(card(3).getByRole('heading', { level: 3 })).toHaveText('分')
  await expect(card(3)).toContainText(/Taux d’oubli\s*50\s% \(1 \/ 2\)\s*Statut\s*connu/u)
  await expect(card(4).getByRole('heading', { level: 3 })).toHaveText('日')
  await expect(card(4)).toContainText(/Taux d’oubli\s*28\s% \(2 \/ 7\)\s*Statut\s*en cours/u)
  await expect(page.getByRole('button', { name: 'Suivant' })).toBeDisabled()
  // The strip takes the focus: the arrow keys scroll it, one card at a time.
  await strip.focus()
  await page.keyboard.press('ArrowLeft')
  await expect(page.getByText('Fiche 4 sur 5', { exact: true })).toBeVisible()
  // Two quick taps move two cards, even while the first scroll is still running.
  const previous = page.getByRole('button', { name: 'Précédent' })
  await previous.click()
  await previous.click()
  await expect(page.getByText('Fiche 2 sur 5', { exact: true })).toBeVisible()
  await expectShown(1)

  await page.getByRole('button', { name: 'Réviser les plus ratés (5)' }).click()
  await answerAllRight(page, 1)
  await expect(page.getByText('Note : 20 / 20')).toBeVisible()
  const [session] = await storedSessions(page)
  expect(session).toMatchObject({ type: 'mostFailed', score: 20, endedAt: expect.any(Date) })

  await page.getByRole('button', { name: 'Retour à l’accueil' }).click()
  // No new item answered, no quota used: home still offers the 20 new kanji and the 10 new words.
  // 見る from French to Japanese waits for the next study day: its jp_fr card was reviewed (D116).
  await expect(page.getByRole('button', { name: 'Réviser (30)', exact: true })).toBeVisible()
  // All passed today: the list stays empty until the next study day (D123).
  await page.goto('/#/stats')
  await expect(page.getByRole('region', { name: 'Les plus ratés' })).toContainText(
    'Aucun élément à revoir pour l’instant.',
  )
})

test('back during a most failed session leads home, which resumes it', async ({ page }) => {
  await restore(page)
  await page.getByRole('link', { name: 'Statistiques' }).click()
  await tile(page).click()
  await page.getByRole('button', { name: 'Réviser les plus ratés (5)' }).click()
  await expectQuestion(page, 1)
  await page.getByRole('button', { name: 'Je ne sais pas' }).click()
  await expect(page.getByRole('button', { name: 'Suivant' })).toBeVisible()
  // The correction reads its details before the answer: no next review nor success (D139).
  await expect(page.getByText('À revoir')).toBeHidden()
  await expect(page.getByText('Réussite')).toBeHidden()

  // Opened right above home, as from home: back leads home (D82), which offers to resume it.
  await page.goBack()
  await page.getByRole('button', { name: 'Reprendre la session (2 / 5)' }).click()
  await answerAllRight(page, 2)
  // Four L+ and one ? out of five.
  await expect(page.getByText('Note : 16 / 20')).toBeVisible()
  const [session] = await storedSessions(page)
  expect(session).toMatchObject({ type: 'mostFailed', score: 16 })

  await page.getByRole('button', { name: 'Retour à l’accueil' }).click()
  await expect(page.getByRole('button', { name: /^Réviser/ })).toBeVisible()
  await page.goBack()
  expect(page.url()).toBe('about:blank')

  // Passed today, four items leave the list until the next study day; 人, failed, stays (D123).
  await page.goto('/#/stats')
  await expect(tile(page)).toHaveAccessibleName('Les plus ratés 1 élément')
})

test('no most failed session starts while a normal one can be resumed (D79)', async ({ page }) => {
  await restore(page)
  await page.getByRole('link', { name: 'Tango, accueil' }).click()
  await page.getByRole('button', { name: 'Réviser (31)', exact: true }).click()
  await page.getByRole('button', { name: 'Je ne sais pas' }).click()
  await expect(page.getByRole('button', { name: 'Suivant' })).toBeVisible()
  await page.goBack()
  await expect(page.getByRole('button', { name: 'Reprendre la session (2 / 31)' })).toBeVisible()

  await page.getByRole('link', { name: 'Statistiques' }).click()
  await tile(page).click()
  await expect(page.getByRole('status')).toHaveText(
    'Une session est en cours : reprends-la depuis l’accueil.',
  )
  await expect(page.getByRole('button', { name: /^Réviser les plus ratés/ })).toBeHidden()
  expect((await storedSessions(page)).map((session) => session.type)).toEqual(['normal'])

  await page.getByRole('link', { name: 'Tango, accueil' }).click()
  await expect(page.getByRole('button', { name: 'Reprendre la session (2 / 31)' })).toBeVisible()
})

test('the browse screen stacks once above Stats: back, the Stats icon and the title', async ({
  page,
}) => {
  await restore(page)
  await page.getByRole('link', { name: 'Statistiques' }).click()
  const stats = page.getByRole('heading', { name: 'Statistiques', level: 2 })
  const browse = page.getByRole('heading', { name: 'Les plus ratés', level: 2 })

  await tile(page).click()
  await expect(browse).toBeVisible()
  await page.goBack()
  await expect(stats).toBeVisible()

  // The Stats icon goes back to Stats instead of stacking it twice.
  await tile(page).click()
  await page.getByRole('link', { name: 'Statistiques' }).click()
  await expect(stats).toBeVisible()
  await page.goBack()
  await expect(page.getByRole('button', { name: /^Réviser/ })).toBeVisible()

  // The title goes back two entries, to home: back from home still leaves.
  await page.getByRole('link', { name: 'Statistiques' }).click()
  await tile(page).click()
  await expect(browse).toBeVisible()
  await page.getByRole('link', { name: 'Tango, accueil' }).click()
  await expect(page.getByRole('button', { name: /^Réviser/ })).toBeVisible()
  await page.goBack()
  expect(page.url()).toBe('about:blank')
})

test('without a forgotten item, the tile opens nothing and no session can start', async ({
  page,
}) => {
  await page.goto('/#/stats')
  const section = page.getByRole('region', { name: 'Les plus ratés' })
  await expect(section).toContainText('Aucun élément à revoir pour l’instant.')
  await expect(section.getByRole('link')).toHaveCount(0)

  await page.goto('/#/stats/most-failed')
  await expect(page.getByText('Aucun élément à revoir pour l’instant.')).toBeVisible()
  await expect(page.getByRole('button', { name: /^Réviser les plus ratés/ })).toBeHidden()
})
