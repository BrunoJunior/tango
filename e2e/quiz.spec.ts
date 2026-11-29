import { expect, test, type Page } from '@playwright/test'
import { studyDay } from '../src/domain/learning/study-day.ts'

interface StoredReview {
  cardKey: string
  sessionId: string
  path: string
  rating: string
  typedAnswer?: string
}

interface StoredCard {
  cardKey: string
  due: Date
}

function storedRecords<T>(page: Page, storeName: 'cards' | 'reviews'): Promise<T[]> {
  return page.evaluate(
    (name) =>
      new Promise<T[]>((resolve, reject) => {
        const open = indexedDB.open('tango')
        open.onerror = () => reject(open.error)
        open.onsuccess = () => {
          const request = open.result.transaction(name).objectStore(name).getAll()
          request.onerror = () => reject(request.error)
          request.onsuccess = () => resolve(request.result as T[])
        }
      }),
    storeName,
  )
}

test('each answer is saved with its path, rating and typed answer', async ({ page }) => {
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
  await page.getByRole('button', { name: 'Je sais' }).click()
  await page.getByRole('button', { name: "J'avais faux" }).click()

  await expect(kanji).not.toHaveText(third ?? '')

  const reviews = await storedRecords<StoredReview>(page, 'reviews')
  expect(reviews).toEqual([
    expect.objectContaining({ cardKey: `kanji:${first}:meaning`, path: '?', rating: 'Again' }),
    expect.objectContaining({
      cardKey: `kanji:${second}:meaning`,
      path: 'L+',
      rating: 'Good',
      typedAnswer: 'dire',
    }),
    expect.objectContaining({ cardKey: `kanji:${third}:meaning`, path: 'L-', rating: 'Again' }),
  ])
  expect(reviews[0]).not.toHaveProperty('typedAnswer')
  expect(new Set(reviews.map((review) => review.sessionId)).size).toBe(1)
})

test('an answered kanji gets a card due on a later study day', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Commencer' }).click()

  const kanji = page.getByRole('heading', { level: 2 })
  await expect(kanji).toHaveText(/^.$/u)
  const answered = await kanji.textContent()
  await page.getByRole('button', { name: 'Je sais' }).click()
  await page.getByRole('button', { name: "J'avais juste" }).click()
  await expect(kanji).not.toHaveText(answered ?? '')

  const cards = await storedRecords<StoredCard>(page, 'cards')
  expect(cards).toEqual([expect.objectContaining({ cardKey: `kanji:${answered}:meaning` })])
  const today = studyDay(new Date())
  expect(cards.map((card) => studyDay(card.due) > today)).toEqual([true])
})

test('new kanji answered today are deducted from the daily quota', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Commencer' }).click()
  await expect(page.getByText('1 / 20')).toBeVisible()

  const kanji = page.getByRole('heading', { level: 2 })
  await expect(kanji).toHaveText(/^.$/u)
  const first = await kanji.textContent()
  await page.getByRole('button', { name: 'Je ne sais pas' }).click()
  await page.getByRole('button', { name: 'Suivant' }).click()
  await expect(kanji).not.toHaveText(first ?? '')
  await page.getByRole('button', { name: 'Je ne sais pas' }).click()
  await expect(page.getByText('Traits')).toBeVisible()

  // Reloading must not hand out a fresh quota: 2 of the 20 new kanji of the day are used.
  await page.reload()
  await page.getByRole('button', { name: 'Commencer' }).click()
  await expect(page.getByText('1 / 18')).toBeVisible()
})

test('a failed kanji comes back as a due review on the next study day', async ({ page }) => {
  await page.clock.install({ time: new Date(2026, 10, 29, 10, 0) })
  await page.goto('/')
  await page.getByRole('button', { name: 'Commencer' }).click()
  await page.getByRole('button', { name: 'Je ne sais pas' }).click()
  await expect(page.getByText('Traits')).toBeVisible()

  await page.clock.setSystemTime(new Date(2026, 10, 30, 10, 0))
  await page.reload()
  await page.getByRole('button', { name: 'Commencer' }).click()
  // A fresh daily quota of 20 new kanji, plus the failed one, due again.
  await expect(page.getByText('1 / 21')).toBeVisible()
})

test('once the daily quota is used up and nothing is due, no empty session starts', async ({
  page,
}) => {
  // 20 answers, each waiting out the 350 ms tap guard (D43): close to the 30 s default timeout.
  test.slow()
  await page.goto('/')
  await page.getByRole('button', { name: 'Commencer' }).click()
  for (let position = 1; position <= 20; position++) {
    await expect(page.getByText(`${position} / 20`)).toBeVisible()
    await page.getByRole('button', { name: 'Je ne sais pas' }).click()
    await page.getByRole('button', { name: 'Suivant' }).click()
  }
  await expect(page.getByText('Session terminée.')).toBeVisible()

  await page.getByRole('button', { name: 'Retour à l’accueil' }).click()
  await page.getByRole('button', { name: 'Commencer' }).click()
  await expect(page.getByRole('status')).toHaveText(/Rien à réviser/)
  await expect(page.getByRole('heading', { level: 2 })).toBeHidden()
})
