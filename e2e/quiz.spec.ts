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
  await page.getByRole('button', { name: 'Je sais' }).click()
  await page.getByRole('button', { name: "J'avais faux" }).click()

  await expect(kanji).not.toHaveText(third ?? '')
  const fourth = await kanji.textContent()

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

  // Only IndexedDB survives the reload: the new session must skip the three answered kanji.
  await page.reload()
  await page.getByRole('button', { name: 'Commencer' }).click()
  await expect(kanji).toHaveText(fourth ?? '')
  await expect(page.getByText('1 / 20')).toBeVisible()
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
