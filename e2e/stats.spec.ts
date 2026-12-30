import { readFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'
import { parseKanjiList, parseWords } from '../src/infrastructure/reference-format.ts'

/** Kanji per JLPT level (`null`: without a level), from the reference data the app loads. */
const kanji = parseKanjiList(JSON.parse(readFileSync('generated/kanji.json', 'utf8')))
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

test('the JLPT tile shows a ring per level and opens their table, back leads home', async ({
  page,
}) => {
  await page.goto('/')
  await page.getByRole('link', { name: 'Paramètres' }).click()
  await page.getByRole('link', { name: 'Sauvegarde' }).click()
  await page.getByLabel('Restaurer une sauvegarde').setInputFiles({
    name: 'tango-backup-2026-11-29.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(BACKUP)),
  })
  await expect(page.getByRole('status')).toContainText('Sauvegarde restaurée')

  await page.getByRole('link', { name: 'Statistiques' }).click()
  const stats = page.getByRole('heading', { name: 'Statistiques', level: 2 })
  await expect(stats).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Complétion JLPT', level: 3 })).toBeVisible()
  // The whole tile is a link named by its title; the rings and the legend are hidden (D119).
  const tile = page.getByRole('link', { name: 'Complétion JLPT', exact: true })
  // The total percent in the hole, then the one-line legend, no number: 3 kanji completed of all,
  // Extra included, is under 1 % (D141).
  await expect(tile).toHaveText(/^Complétion JLPT\s*0\s*N5\s*N4\s*N3\s*N2\s*N1\s*Extra$/)
  await expect(tile.locator('svg text')).toHaveText(String(Math.floor((3 * 100) / kanji.length)))
  // Six pale rings; only N5 filled: one kanji without a level is under 1 %, nothing to fill.
  await expect(tile.locator('circle[stroke-opacity="0.16"]')).toHaveCount(6)
  // N5: one shade per status, mastered (見), known (人) then in progress (日), each from where the
  // previous one ends; the known one ends at the percent of the table (D124).
  const filled = tile.locator('path[stroke-opacity]')
  await expect(filled).toHaveCount(3)
  const bound = (kanjiSoFar: number) => Math.floor((kanjiSoFar * 100) / total('N5'))
  const shades = [
    { opacity: '1', start: 0, end: bound(1) },
    { opacity: '0.75', start: bound(1), end: bound(2) },
    { opacity: '0.5', start: bound(2), end: bound(3) },
  ]
  for (const [index, { opacity, start, end }] of shades.entries()) {
    const segment = filled.nth(index)
    await expect(segment).toHaveAttribute('stroke-opacity', opacity)
    // The inner ring of six: 16 wide around the hole of 24.
    await expect(segment).toHaveAttribute('d', arc(32, start, end))
  }

  await tile.click()
  await expect(page.getByRole('heading', { name: 'Complétion JLPT', level: 2 })).toBeVisible()
  // One block per level, its completion under its name (D133).
  const blocks = page.getByRole('region', { name: /^(N\d|Extra)$/ })
  await expect(blocks).toHaveCount(6)
  await expect(blocks.locator('h3, p')).toHaveText([
    'N5',
    // Completed: 人 and 見, of which 見 mastered; then 日 in progress (D124).
    new RegExp(`^2 / ${total('N5')} \\(\\d+\\s%\\), dont 1\\sassimilé\\s; 1\\sen\\scours$`),
    'N4',
    new RegExp(`^0 / ${total('N4')} \\(0\\s%\\)$`),
    'N3',
    new RegExp(`^0 / ${total('N3')} \\(`),
    'N2',
    new RegExp(`^0 / ${total('N2')} \\(`),
    'N1',
    new RegExp(`^0 / ${total('N1')} \\(`),
    'Extra',
    // Over 100 kanji without a level: one completed is under 1 %; known, none mastered.
    new RegExp(`^1 / ${total(null)} \\(<\\s1\\s%\\)$`),
  ])

  // A sub-screen stacked once above Stats (D110); opened from another header screen, Stats
  // replaced it: back leads home (D82).
  await page.goBack()
  await expect(stats).toBeVisible()
  await page.goBack()
  await expect(page.getByRole('button', { name: /^Réviser/ })).toBeVisible()
})

test('the JLPT sub-screen shows every kanji of each level as a square that opens its sheet', async ({
  page,
}) => {
  await page.goto('/')
  await page.getByRole('link', { name: 'Paramètres' }).click()
  await page.getByRole('link', { name: 'Sauvegarde' }).click()
  await page.getByLabel('Restaurer une sauvegarde').setInputFiles({
    name: 'tango-backup-2026-11-29.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(BACKUP)),
  })
  await expect(page.getByRole('status')).toContainText('Sauvegarde restaurée')
  await page.getByRole('link', { name: 'Statistiques' }).click()
  await page.getByRole('link', { name: 'Complétion JLPT', exact: true }).click()

  // A block per level, which tells its kanji count (D133).
  const levels = [
    ['N5', 'N5'],
    ['N4', 'N4'],
    ['N3', 'N3'],
    ['N2', 'N2'],
    ['N1', 'N1'],
    ['Extra', null],
  ] as const
  for (const [name, level] of levels) {
    const block = page.getByRole('region', { name, exact: true })
    await expect(block.getByText(new RegExp(`^\\d+ / ${total(level)} \\(`))).toBeVisible()
  }
  // A square per kanji, only those near the viewport drawn: N1 once scrolled to (D148).
  const n1 = page.getByRole('region', { name: 'N1', exact: true })
  await expect(n1.getByRole('link')).toHaveCount(0)
  await n1.getByRole('heading').scrollIntoViewIfNeeded()
  await expect(n1.getByRole('link').first()).toBeVisible()
  // Back from the sheet of a square far down, the square is drawn again and focused (D133).
  const farSquare = page.getByRole('link', {
    name: (await n1.getByRole('link').first().getAttribute('aria-label')) ?? '',
    exact: true,
  })
  await farSquare.click()
  await expect(page.getByRole('heading', { name: 'Fiche du kanji', level: 2 })).toBeVisible()
  await page.goBack()
  await expect(farSquare).toBeFocused()
  await expect(farSquare).toBeInViewport()
  await page.evaluate(() => scrollTo(0, 0))
  // Mastered, known, in progress, then the new ones.
  const n5 = page.getByRole('region', { name: 'N5', exact: true }).getByRole('link')
  await expect(n5.nth(0)).toHaveAccessibleName('見, assimilé')
  await expect(n5.nth(1)).toHaveAccessibleName('人, connu')
  await expect(n5.nth(2)).toHaveAccessibleName('日, en cours')
  await expect(n5.nth(3)).toHaveAccessibleName(/, nouveau$/)

  const square = page.getByRole('link', { name: '人, connu' })
  await square.click()
  await expect(page.getByRole('heading', { name: 'Fiche du kanji', level: 2 })).toBeVisible()
  await expect(page.getByRole('heading', { name: '人', level: 3 })).toBeVisible()
  await expect(page.getByRole('definition').filter({ hasText: /^connu$/ })).toBeVisible()
  // The sheet alone: no strip to browse.
  await expect(page.getByRole('button', { name: 'Suivant' })).toHaveCount(0)

  // Back to the grid, the focus on the square just opened.
  await page.goBack()
  await expect(page.getByRole('heading', { name: 'Complétion JLPT', level: 2 })).toBeVisible()
  await expect(square).toBeFocused()

  // From the sheet, three entries above home, a header icon still opens its screen right above
  // home: back from it leads home (D82, D133).
  await square.click()
  await expect(page.getByRole('heading', { name: 'Fiche du kanji', level: 2 })).toBeVisible()
  await page.getByRole('link', { name: 'Recherche' }).click()
  await expect(page.getByRole('heading', { name: 'Recherche', level: 2 })).toBeVisible()
  await page.goBack()
  await expect(page.getByRole('button', { name: /^Réviser/ })).toBeVisible()
})

/** The arc of a ring shade, from `start` to `end` percent, as `CompletionRings` draws it. */
function arc(radius: number, start: number, end: number): string {
  const point = (percent: number) => {
    const angle = (percent / 50) * Math.PI
    return `${140 + radius * Math.sin(angle)} ${140 - radius * Math.cos(angle)}`
  }
  const half = `A ${radius} ${radius} 0 0 1`
  return `M ${point(start)} ${half} ${point((start + end) / 2)} ${half} ${point(end)}`
}

/** Ranks from `first` to `last`. */
function ranks(first: number, last: number): number[] {
  return Array.from({ length: last - first + 1 }, (_, index) => first + index)
}

/** Reference words; those in jōyō kanji have a reading to ask (D117). */
const words = parseWords(
  JSON.parse(readFileSync('generated/words.json', 'utf8')),
  new Set(kanji.map(({ character }) => character)),
)

test('the facet tile shows a ring per facet and opens a grid per facet, whose items open their sheet', async ({
  page,
}) => {
  await page.goto('/')
  await page.getByRole('link', { name: 'Paramètres' }).click()
  await page.getByRole('link', { name: 'Sauvegarde' }).click()
  await page.getByLabel('Restaurer une sauvegarde').setInputFiles({
    name: 'tango-backup-2026-11-29.json',
    mimeType: 'application/json',
    buffer: Buffer.from(
      JSON.stringify({
        ...BACKUP,
        cards: [
          ...BACKUP.cards,
          card('word:31:fr_jp', 3), // 見る, in progress
          card('word:31:reading', 10), // known
          card('word:28:reading', 30), // 人, mastered
          // JP → FR: words 1 to 40 mastered (word 1 in BACKUP), 41 to 60 known, 61 to 80 in progress.
          ...ranks(2, 40).map((rank) => card(`word:${rank}:jp_fr`, 30)),
          ...ranks(41, 60).map((rank) => card(`word:${rank}:jp_fr`, 10)),
          ...ranks(61, 80).map((rank) => card(`word:${rank}:jp_fr`, 3)),
        ],
      }),
    ),
  })
  await expect(page.getByRole('status')).toContainText('Sauvegarde restaurée')
  await page.getByRole('link', { name: 'Statistiques' }).click()
  const stats = page.getByRole('heading', { name: 'Statistiques', level: 2 })
  await expect(stats).toBeVisible()

  // Right after the JLPT tile, the same drawing: rings and legend hidden, the link named by its
  // title (D125).
  await expect(page.getByRole('heading', { level: 3 }).nth(1)).toHaveText('Complétion par type')
  const tile = page.getByRole('link', { name: 'Complétion par type', exact: true })
  await expect(tile).toHaveText(
    /^Complétion par type\s*\d+\s*Kanji\s*JP\s→\sFR\s*FR\s→\sJP\s*Lecture$/,
  )
  // The total percent from the summed counts of the table below, not an average of the rings
  // (D141): 3 kanji, 60 JP → FR, 0 FR → JP and 2 readings completed.
  const readings = words.filter(({ prerequisiteKanji }) => prerequisiteKanji.length > 0).length
  await expect(tile.locator('svg text')).toHaveText(
    String(Math.floor(((3 + 60 + 0 + 2) * 100) / (kanji.length + 2 * words.length + readings))),
  )
  await expect(tile.locator('circle[stroke-opacity="0.16"]')).toHaveCount(4)
  // Under 1 %, the kanji, FR → JP and reading rings draw nothing; JP → FR draws its three shades,
  // in the colour of its facet (D124).
  const filled = tile.locator('path[stroke-opacity]')
  await expect(filled).toHaveCount(3)
  const bound = (wordsSoFar: number) => Math.floor((wordsSoFar * 100) / words.length)
  const shades = [
    { opacity: '1', start: 0, end: bound(40) },
    { opacity: '0.75', start: bound(40), end: bound(60) },
    { opacity: '0.5', start: bound(60), end: bound(80) },
  ]
  for (const [index, { opacity, start, end }] of shades.entries()) {
    const segment = filled.nth(index)
    await expect(segment).toHaveClass('stroke-facet-jp-fr')
    await expect(segment).toHaveAttribute('stroke-opacity', opacity)
    // The second ring of four, each 25.5 wide, 3 apart, around the hole of 24.
    await expect(segment).toHaveAttribute('d', arc(65.25, start, end))
  }

  await tile.click()
  await expect(page.getByRole('heading', { name: 'Complétion par type', level: 2 })).toBeVisible()
  // A tile per facet, in the order of the rings, each a link named by its facet and completion.
  const facetTiles = page.getByRole('region').getByRole('link')
  await expect(facetTiles).toHaveText([
    new RegExp(
      `^Kanji\\s*3 / ${kanji.length} \\(<\\s1\\s%\\), dont 1\\sassimilé\\s; 1\\sen\\scours$`,
    ),
    new RegExp(
      `^JP\\s→\\sFR\\s*60 / ${words.length} \\(${bound(60)}\\s%\\), dont 40\\sassimilés\\s; 20\\sen\\scours$`,
    ),
    new RegExp(`^FR\\s→\\sJP\\s*0 / ${words.length} \\(0\\s%\\)\\s; 1\\sen\\scours$`),
    new RegExp(`^Lecture\\s*2 / ${readings} \\(<\\s1\\s%\\), dont 1\\sassimilé$`),
  ])

  // The grid of a facet: every word as a button, mastered first, by CSV rank (#167).
  await facetTiles.nth(1).click()
  await expect(page.getByRole('heading', { name: 'JP → FR', level: 2 })).toBeVisible()
  await expect(page.getByText(new RegExp(`^60 / ${words.length} \\(`))).toBeVisible()
  const buttons = page.getByRole('link', { name: /, (nouveau|vu|en cours|connu|assimilé)$/ })
  await expect(buttons.nth(0)).toHaveAccessibleName(/, assimilé$/)
  await expect(buttons.nth(40)).toHaveAccessibleName(/, connu$/)
  await expect(buttons.nth(60)).toHaveAccessibleName(/, en cours$/)
  const button = page.getByRole('link', {
    name: (await buttons.nth(40).getAttribute('aria-label')) ?? '',
    exact: true,
  })
  // The new ones next, drawn once scrolled to (D148).
  await page.evaluate(() => scrollBy(0, innerHeight))
  await expect(page.getByRole('link', { name: /, nouveau$/ }).first()).toBeVisible()
  await page.evaluate(() => scrollTo(0, 0))

  // A button opens the sheet of the word, alone; back returns the focus to it.
  await button.click()
  await expect(page.getByRole('heading', { name: 'Fiche du mot', level: 2 })).toBeVisible()
  await expect(page.getByRole('definition').filter({ hasText: /^connu$/ })).toBeVisible()
  await page.goBack()
  await expect(page.getByRole('heading', { name: 'JP → FR', level: 2 })).toBeVisible()
  await expect(button).toBeFocused()

  // From the sheet, four entries above home, the home icon still leads home (D82, #167).
  await button.click()
  await expect(page.getByRole('heading', { name: 'Fiche du mot', level: 2 })).toBeVisible()
  await page.getByRole('link', { name: 'Tango, accueil' }).click()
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
  await page.getByRole('link', { name: 'Paramètres' }).click()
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
          review(new Date(2026, 10, 28, 3, 30), 'L+', 'Good'), // before 4 a.m.: 27 November
          ...Array.from({ length: 5 }, () => review(new Date(2026, 10, 28, 9, 0), 'L+', 'Good')),
          review(new Date(2026, 10, 30, 9, 0), 'L+', 'Good'),
          review(new Date(2026, 10, 30, 9, 1), 'L-', 'Again'),
          review(new Date(2026, 10, 30, 9, 2), '?', 'Again'),
        ],
      }),
    ),
  })
  await expect(page.getByRole('status')).toContainText('Sauvegarde restaurée')
  await page.getByRole('link', { name: 'Statistiques' }).click()

  const stats = page.getByRole('heading', { name: 'Statistiques', level: 2 })
  const rows = page.getByRole('row')

  // A bar, or a stub for 0, on each of the 30 days; the whole tile, named by its title, opens
  // the table of the values, a sub-screen stacked once above Stats (D110).
  const answers = page.getByRole('link', { name: 'Réponses par jour', exact: true })
  await expect(answers.locator('svg rect')).toHaveCount(30)
  // Lines at each quarter, the largest count rounded up to a multiple of 4: 5 gives 8 (D112).
  await expect(answers.locator(':has(+ svg) > span')).toHaveText(['8', '6', '4', '2'])
  await expect(answers.getByText('Voir les valeurs')).toHaveCount(0)
  await answers.click()
  await expect(page.getByRole('heading', { name: 'Réponses par jour', level: 2 })).toBeVisible()
  await expect(rows).toHaveCount(31)
  await expect(rows.first()).toHaveText(/^Jour\s*Réponses$/)
  await expect(rows.nth(1)).toHaveText(/^dim\. 1 nov\.\s*2$/)
  await expect(rows.filter({ hasText: '27 nov.' })).toHaveText(/1$/)
  await expect(rows.filter({ hasText: '28 nov.' })).toHaveText(/5$/)
  await expect(rows.filter({ hasText: '29 nov.' })).toHaveText(/0$/)
  await expect(rows.last()).toHaveText(/^lun\. 30 nov\.\s*3$/)
  await page.goBack()
  await expect(stats).toBeVisible()

  // No bar on a day without answers: 1, 27, 28 and 30 November only.
  const errors = page.getByRole('link', { name: 'Taux d’erreur par jour', exact: true })
  await expect(errors.locator('svg rect')).toHaveCount(4)
  // The largest rate, 67 %, rounded up to a multiple of 20 % (D114).
  await expect(errors.locator(':has(+ svg) > span')).toHaveText(['80 %', '60 %', '40 %', '20 %'])
  await errors.click()
  await expect(
    page.getByRole('heading', { name: 'Taux d’erreur par jour', level: 2 }),
  ).toBeVisible()
  await expect(rows.first()).toHaveText(/^Jour\s*Taux d’erreur$/)
  await expect(rows.nth(1)).toHaveText(/1 nov\.\s*50\s%\s\(1 \/ 2\)$/)
  await expect(rows.filter({ hasText: '28 nov.' })).toHaveText(/0\s%\s\(0 \/ 5\)$/)
  await expect(rows.filter({ hasText: '29 nov.' })).toHaveText(/aucune réponse$/)
  await expect(rows.last()).toHaveText(/30 nov\.\s*67\s%\s\(2 \/ 3\)$/)
  await page.goBack()
  await expect(stats).toBeVisible()
  // From a sub-screen, the title goes back two entries, to home: back from home still leaves (D82).
  await errors.click()
  await page.getByRole('link', { name: 'Tango, accueil' }).click()
  await expect(page.getByRole('button', { name: /^Réviser/ })).toBeVisible()
  await page.goBack()
  expect(page.url()).toBe('about:blank')
})

/** A session of `paths` answers on 人, ended at `endedAt`, scored as they say. */
function scoredSession(id: string, endedAt: Date, score: number | undefined, paths: string[]) {
  const startedAt = new Date(endedAt.getTime() - 10 * 60_000)
  return {
    session: {
      id,
      type: 'normal',
      startedAt: startedAt.toISOString(),
      ...(score === undefined ? {} : { endedAt: endedAt.toISOString(), score }),
    },
    reviews: paths.map((path) => ({
      ...review(startedAt, path, path === 'L+' ? 'Good' : path === 'Q+' ? 'Hard' : 'Again'),
      sessionId: id,
    })),
  }
}

test('the average tile shows the weighted average of the finished sessions and opens its months', async ({
  page,
}) => {
  // Mid-morning of study day 2026-12-01: the chart runs from January to December 2026.
  await page.clock.install({ time: new Date(2026, 11, 1, 10, 0) })
  // No finished session yet: no tile, and the sub-screen says so (D111).
  await page.goto('/#/stats')
  await expect(page.getByRole('heading', { name: 'Complétion JLPT' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Moyenne' })).toBeHidden()
  await page.goto('/#/average')
  await expect(page.getByText('Aucune session terminée pour l’instant.')).toBeVisible()

  const sessions = [
    // Before the 12 months: in the overall average only.
    scoredSession('old', new Date(2025, 10, 20, 9, 10), 0, ['L-', 'L-']),
    scoredSession('october', new Date(2026, 9, 15, 9, 10), 20, ['L+', 'L+']),
    scoredSession('november', new Date(2026, 10, 30, 9, 10), 7.5, ['L+', 'Q+', 'L-', '?']),
    scoredSession('december', new Date(2026, 11, 1, 9, 10), 15, ['L+', 'Q+']),
    scoredSession('december-2', new Date(2026, 11, 1, 9, 40), 20, ['L+', 'L+', 'L+', 'L+']),
    // Interrupted: its answers are left out.
    scoredSession('interrupted', new Date(2026, 10, 30, 18, 10), undefined, ['L+', 'L+']),
  ]
  await page.goto('/')
  await page.getByRole('link', { name: 'Paramètres' }).click()
  await page.getByRole('link', { name: 'Sauvegarde' }).click()
  await page.getByLabel('Restaurer une sauvegarde').setInputFiles({
    name: 'tango-backup-2026-12-01.json',
    mimeType: 'application/json',
    buffer: Buffer.from(
      JSON.stringify({
        ...BACKUP,
        version: 3,
        cards: [],
        // A review restored from a version 1 or 2 backup, without its session.
        reviews: [
          ...sessions.flatMap(({ reviews }) => reviews),
          { ...review(new Date(2026, 10, 1, 9, 0), '?', 'Again'), sessionId: 'restored-v2' },
        ],
        sessions: sessions.map(({ session }) => session),
      }),
    ),
  })
  await expect(page.getByRole('status')).toContainText('Sauvegarde restaurée')
  await page.getByRole('link', { name: 'Tango, accueil' }).click()

  // 9 points over 14 answers: 12,9, where the plain mean of the five scores would give 12,5.
  const tile = page.getByRole('link', { name: /^Moyenne/u })
  await expect(tile).toHaveAccessibleName(/^Moyenne\s*12,9 \/ 20\s*Toutes les sessions terminées$/u)
  // Twelve places, a bar in October, November and December only.
  await expect(tile.locator('svg[viewBox="0 0 3 100"] rect')).toHaveCount(3)

  const rows = page.getByRole('row')
  const expectAverageScreen = async () => {
    await expect(page.getByRole('heading', { name: 'Moyenne par mois', level: 2 })).toBeVisible()
    await expect(rows).toHaveCount(13)
    await expect(rows.first()).toHaveText(/^Mois\s*Moyenne$/u)
    await expect(rows.nth(1)).toHaveText(/^janv\. 2026\s*aucune session$/u)
    await expect(rows.filter({ hasText: 'oct. 2026' })).toHaveText(/20 \/ 20 \(1 session\)$/u)
    await expect(rows.filter({ hasText: 'nov. 2026' })).toHaveText(/7,5 \/ 20 \(1 session\)$/u)
    await expect(rows.last()).toHaveText(/^déc\. 2026\s*18,3 \/ 20 \(2 sessions\)$/u)
  }
  await tile.click()
  await expectAverageScreen()
  // A sub-screen right above home: back leads home (D82).
  await page.goBack()
  await expect(page.getByRole('button', { name: /^Réviser/u })).toBeVisible()

  // The same tile on Stats, under its h3; its sub-screen stacks once above Stats (D98).
  await page.getByRole('link', { name: 'Statistiques' }).click()
  await expect(page.getByRole('heading', { name: 'Moyenne', level: 3 })).toBeVisible()
  await tile.click()
  await expectAverageScreen()
  await page.goBack()
  await expect(page.getByRole('heading', { name: 'Statistiques', level: 2 })).toBeVisible()
  await page.goBack()
  await expect(page.getByRole('button', { name: /^Réviser/u })).toBeVisible()
})
