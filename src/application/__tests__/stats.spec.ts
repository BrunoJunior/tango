// Must stay first: it installs the global indexedDB that Dexie needs when database.ts is imported.
import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Card } from '../../domain/card/card.ts'
import { db } from '../../infrastructure/database.ts'
import { loadCompletions } from '../stats.ts'

// 人 (N5) and 的 (no level) in the reference; 水 (word 1) has a reading to ask, これ (word 2) not.
vi.mock('../../infrastructure/reference-data.ts', () => ({
  loadKanji: () =>
    Promise.resolve([
      { character: '人', jlpt: 'N5' },
      { character: '的', jlpt: null },
    ]),
  loadWords: () =>
    Promise.resolve([
      { rank: 1, prerequisiteKanji: ['水'] },
      { rank: 2, prerequisiteKanji: [] },
    ]),
}))

function card(cardKey: string, stability: number): Card {
  return {
    cardKey,
    state: 'review',
    due: new Date(2026, 11, 5, 9, 0),
    stability,
    difficulty: 5,
    scheduledDays: 6,
    learningSteps: 0,
    reps: 3,
    lapses: 0,
    lastReview: new Date(2026, 10, 29, 9, 0),
    lastRating: 'Good',
  }
}

describe('loadCompletions', () => {
  beforeEach(async () => {
    await Promise.all(db.tables.map((table) => table.clear()))
  })

  it('counts the stored cards by JLPT level and by facet over the reference items', async () => {
    await db.cards.bulkPut([
      card('kanji:人:meaning', 30),
      card('word:1:fr_jp', 3),
      card('word:1:reading', 10),
      card('word:1:jp_fr', 30),
      card('word:2:jp_fr', 10),
      // Not in the reference: ignored.
      card('word:3:jp_fr', 30),
    ])

    const { levels, facets } = await loadCompletions()

    expect(levels).toEqual([
      { level: 'N5', inProgress: 0, known: 0, mastered: 1, total: 1 },
      ...['N4', 'N3', 'N2', 'N1'].map((level) => ({
        level,
        inProgress: 0,
        known: 0,
        mastered: 0,
        total: 0,
      })),
      { level: null, inProgress: 0, known: 0, mastered: 0, total: 1 },
    ])
    expect(facets).toEqual([
      { facet: 'meaning', inProgress: 0, known: 0, mastered: 1, total: 2 },
      { facet: 'jp_fr', inProgress: 0, known: 1, mastered: 1, total: 2 },
      { facet: 'fr_jp', inProgress: 1, known: 0, mastered: 0, total: 2 },
      { facet: 'reading', inProgress: 0, known: 1, mastered: 0, total: 1 },
    ])
  })
})
