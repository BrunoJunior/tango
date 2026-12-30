import { readdirSync, readFileSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import { expect, test, type Page } from '@playwright/test'
import { ecoIndex, ecoIndexGrade } from './ecoindex.ts'

// EcoIndex of each screen and gzip size of the build, against the targets of D147: grade A on
// every screen once the service worker controls the page, at least B on a first visit, as the
// reference grades them (GreenTracker), and a first load under 350 Ko gzip. GitHub Pages serves
// gzip: every size here is the gzip of the body, in Ko of 1000 bytes as the reference. A screen
// counts the requests of the page only, as GreenIT-Analysis does: the precache downloads of the
// service worker are in the first load size of the build instead.

// Worst grade allowed; grade letters sort best first.
const REPEAT_TARGET = 'A'
const FIRST_TARGET = 'B'
const FIRST_LOAD_MAX_KO = 350

/**
 * Screens not at target yet, by case, with the issue that works on them: their score must stay
 * under target (the entry is removed when the issue lands), the others must reach it.
 */
const KNOWN_GAPS: Readonly<Record<string, string>> = {
  'first load size': '#182',
  ...Object.fromEntries(
    ['first', 'repeat'].flatMap((visit) =>
      ['JLPT grid', 'kanji grid', 'JP → FR grid', 'FR → JP grid', 'reading grid'].map((screen) => [
        `${visit}: ${screen}`,
        '#183',
      ]),
    ),
  ),
}

test('the EcoIndex formula gives the value of the reference implementation', () => {
  // README of the ecoindex python package: 100 elements, 100 requests, 100 Ko give B, 72.
  expect(ecoIndex(100, 100, 100)).toBe(72)
  expect(ecoIndexGrade(72)).toBe('B')
  // The ends of the scale: nothing at all, then past the last quantile of every table.
  expect(ecoIndex(0, 0, 0)).toBe(100)
  expect(ecoIndex(600_000, 4000, 230_000)).toBe(0)
  // A grade needs a score strictly above its bound.
  expect(ecoIndexGrade(81)).toBe('A')
  expect(ecoIndexGrade(80)).toBe('B')
  expect(ecoIndexGrade(5)).toBe('G')
})

/** Gzip Ko of each kind of built asset: today, plus a small margin, to catch a regression. */
const ASSET_CEILINGS_KO = { js: 112, css: 8, kanji: 140, words: 190 }

test('each kind of built asset stays under its gzip ceiling, the first load under its target', () => {
  const sizes = { js: 0, css: 0, kanji: 0, words: 0 }
  let firstLoad = 0
  for (const entry of readdirSync('dist', { recursive: true, withFileTypes: true })) {
    // Not fetched by the app: GitHub Pages settings, and the SVG sources of the icons.
    if (!entry.isFile() || ['CNAME', '.nojekyll'].includes(entry.name)) continue
    if (entry.name.endsWith('.svg')) continue
    const ko = gzipSync(readFileSync(`${entry.parentPath}/${entry.name}`)).length / 1000
    // Every other file is downloaded once on the first launch: by the page or the precache.
    firstLoad += ko
    if (!entry.parentPath.endsWith('assets')) continue
    const kind = entry.name.endsWith('.js')
      ? 'js'
      : entry.name.endsWith('.css')
        ? 'css'
        : entry.name.startsWith('kanji-')
          ? 'kanji'
          : entry.name.startsWith('words-')
            ? 'words'
            : null
    if (kind) sizes[kind] += ko
  }
  console.log('Gzip Ko by kind of asset:', sizes, 'first load:', firstLoad)
  for (const [kind, ceiling] of Object.entries(ASSET_CEILINGS_KO)) {
    expect.soft(sizes[kind as keyof typeof sizes], kind).toBeGreaterThan(0)
    expect.soft(sizes[kind as keyof typeof sizes], kind).toBeLessThanOrEqual(ceiling)
  }
  checkTarget('first load size', firstLoad <= FIRST_LOAD_MAX_KO)
})

interface Row {
  screen: string
  dom: number
  requests: number
  ko: number
  score: number
  grade: string
}

for (const visit of ['first', 'repeat'] as const) {
  test(`EcoIndex of every screen, ${visit} visit`, async ({ page }) => {
    test.slow()
    const network = trackNetwork(page)
    await page.goto('/')
    await expect(page.getByRole('button', { name: /^Réviser/u })).toBeVisible()
    await restoreData(page)
    if (visit === 'repeat') {
      await page.evaluate(() => navigator.serviceWorker.ready)
      // Without clientsClaim the first page stays uncontrolled; the next navigation is.
      await page.reload()
      expect(await page.evaluate(() => navigator.serviceWorker.controller !== null)).toBe(true)
      network.reset()
      await page.reload()
    }

    // One load, then the screens by navigation: each counts the requests since the load.
    const rows: Row[] = []
    for (const [screen, open] of SCREENS) {
      await open(page)
      const dom = await settledDomSize(page)
      const { requests, ko } = await network.totals()
      const score = ecoIndex(dom, requests, ko)
      rows.push({
        screen,
        dom,
        requests,
        ko: round(ko),
        score,
        grade: ecoIndexGrade(score),
      })
    }
    console.log(`EcoIndex, ${visit} visit:\n${markdownTable(rows)}`)

    const target = visit === 'repeat' ? REPEAT_TARGET : FIRST_TARGET
    for (const { screen, grade } of rows) checkTarget(`${visit}: ${screen}`, grade <= target)
  })
}

/** Holds a measure to its target, or a known gap to still being one. */
function checkTarget(name: string, met: boolean): void {
  const gap = KNOWN_GAPS[name]
  if (gap) expect.soft(met, `${name} now meets its target: remove the gap (${gap})`).toBe(false)
  else expect.soft(met, `${name} misses its target`).toBe(true)
}

/** Requests answered by the network, not the service worker, and the gzip Ko of their bodies. */
function trackNetwork(page: Page) {
  const sizes: Promise<number>[] = []
  page.on('response', (response) => {
    if (response.fromServiceWorker()) return
    sizes.push(
      response.body().then(
        (body) => gzipSync(body).length,
        () => 0,
      ),
    )
  })
  return {
    reset: () => void sizes.splice(0),
    totals: async () => {
      const all = await Promise.all(sizes)
      return { requests: all.length, ko: all.reduce((sum, size) => sum + size, 0) / 1000 }
    },
  }
}

/** Elements of the page, those inside an SVG left out, as EcoIndex counts them. */
async function settledDomSize(page: Page): Promise<number> {
  const size = () =>
    page.evaluate(
      () => document.querySelectorAll('*').length - document.querySelectorAll('svg *').length,
    )
  let previous = -1
  let current = await size()
  while (current !== previous) {
    previous = current
    await page.waitForTimeout(300)
    current = await size()
  }
  return current
}

/** Opens a screen by its address, in the same document: no new load. */
async function openAddress(page: Page, hash: string, heading: string): Promise<void> {
  await page.evaluate((address) => (location.hash = address), hash)
  await expect(page.getByRole('heading', { name: heading, level: 2, exact: true })).toBeAttached()
}

const SCREENS: readonly (readonly [string, (page: Page) => Promise<void>])[] = [
  [
    'home',
    async (page) => {
      await openAddress(page, '#/', 'Accueil')
      await expect(page.getByRole('button', { name: /^Réviser/u })).toBeVisible()
    },
  ],
  ['new items', (page) => openAddress(page, '#/new-items', 'Nouvelles cartes du jour')],
  ['study list', (page) => openAddress(page, '#/study-list', 'Ma liste')],
  ['scores', (page) => openAddress(page, '#/scores', 'Dernières notes')],
  ['average', (page) => openAddress(page, '#/average', 'Moyenne par mois')],
  ['search', (page) => openAddress(page, '#/search', 'Recherche')],
  [
    'search results',
    async (page) => {
      await page.getByRole('searchbox').fill('a')
      await page.getByRole('searchbox').press('Enter')
      await expect(page.getByRole('heading', { name: 'Résultats pour « a »' })).toBeVisible()
    },
  ],
  ['stats', (page) => openAddress(page, '#/stats', 'Statistiques')],
  ['most failed', (page) => openAddress(page, '#/stats/most-failed', 'Les plus ratés')],
  ['answers per day', (page) => openAddress(page, '#/stats/answers', 'Réponses par jour')],
  ['error rate', (page) => openAddress(page, '#/stats/error-rate', 'Taux d’erreur par jour')],
  ['JLPT grid', (page) => openAddress(page, '#/stats/jlpt', 'Complétion JLPT')],
  ['JLPT kanji sheet', (page) => openAddress(page, '#/stats/jlpt/人', 'Fiche du kanji')],
  ['facets', (page) => openAddress(page, '#/stats/facets', 'Complétion par type')],
  ['kanji grid', (page) => openAddress(page, '#/stats/facets/meaning', 'Kanji')],
  ['JP → FR grid', (page) => openAddress(page, '#/stats/facets/jp_fr', 'JP → FR')],
  ['FR → JP grid', (page) => openAddress(page, '#/stats/facets/fr_jp', 'FR → JP')],
  ['reading grid', (page) => openAddress(page, '#/stats/facets/reading', 'Lecture')],
  [
    'facet item sheet',
    (page) => openAddress(page, '#/stats/facets/jp_fr/word:1:jp_fr', 'Fiche du mot'),
  ],
  ['settings', (page) => openAddress(page, '#/settings', 'Paramètres')],
  ['backup', (page) => openAddress(page, '#/backup', 'Sauvegarde')],
  [
    'session question',
    async (page) => {
      await openAddress(page, '#/', 'Accueil')
      await page.getByRole('button', { name: /^Réviser/u }).click()
      await expect(page.getByText(/^1 \/ \d+$/u)).toBeVisible()
    },
  ],
  [
    'session correction',
    async (page) => {
      await page.getByRole('button', { name: 'Je ne sais pas' }).click()
      await expect(page.getByRole('button', { name: 'Suivant' })).toBeVisible()
    },
  ],
]

/**
 * Restores a few weeks of use, so that every tile and chart has something to draw: 30 kanji and
 * 40 words answered, a finished session of 5 answers on each of the last 14 days.
 */
async function restoreData(page: Page): Promise<void> {
  const kanji = (
    JSON.parse(readFileSync('generated/kanji.json', 'utf8')) as { character: string }[]
  ).slice(0, 30)
  const cardKeys = [
    ...kanji.map(({ character }) => `kanji:${character}:meaning`),
    ...Array.from({ length: 40 }, (_, index) => `word:${index + 1}:jp_fr`),
  ]
  const daysAgo = (days: number) => new Date(Date.now() - days * 86_400_000).toISOString()
  const cards = cardKeys.map((cardKey, index) => ({
    cardKey,
    state: 'review',
    due: daysAgo(-3),
    stability: [3, 10, 30][index % 3],
    difficulty: 5,
    scheduledDays: 6,
    learningSteps: 0,
    reps: 3,
    lapses: 0,
    lastReview: daysAgo(3),
    lastRating: index % 4 === 0 ? 'Again' : 'Good',
  }))
  const days = Array.from({ length: 14 }, (_, index) => index + 1)
  const sessions = days.map((day) => ({
    id: `s${day}`,
    type: 'normal',
    startedAt: daysAgo(day),
    endedAt: daysAgo(day),
    score: 8 + (day % 10),
  }))
  const reviews = days.flatMap((day) =>
    cardKeys.slice(day, day + 5).map((cardKey, index) => ({
      cardKey,
      sessionId: `s${day}`,
      answeredAt: daysAgo(day),
      path: index % 2 === 0 ? 'L+' : 'L-',
      rating: index % 2 === 0 ? 'Good' : 'Again',
    })),
  )
  await openAddress(page, '#/backup', 'Sauvegarde')
  await page.getByLabel('Restaurer une sauvegarde').setInputFiles({
    name: 'tango-backup.json',
    mimeType: 'application/json',
    buffer: Buffer.from(
      JSON.stringify({ version: 3, exportedAt: daysAgo(0), cards, reviews, notes: [], sessions }),
    ),
  })
  await expect(page.getByRole('status')).toContainText('Sauvegarde restaurée')
}

function round(value: number): number {
  return Math.round(value * 10) / 10
}

function markdownTable(rows: readonly Row[]): string {
  return [
    '| Screen | DOM | Requests | Ko | Score | Grade |',
    '| --- | --- | --- | --- | --- | --- |',
    ...rows.map(
      ({ screen, dom, requests, ko, score, grade }) =>
        `| ${screen} | ${dom} | ${requests} | ${ko} | ${score} | ${grade} |`,
    ),
  ].join('\n')
}
