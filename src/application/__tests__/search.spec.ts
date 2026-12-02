// Must stay first: it installs the global indexedDB that Dexie needs when database.ts is imported.
import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { db } from '../../infrastructure/database.ts'
import { searchItems } from '../search.ts'

const { WORD } = vi.hoisted(() => ({
  WORD: {
    rank: 1,
    kanjiForm: '水',
    reading: 'みず',
    category: 'nom',
    translation: 'eau',
    example: '水を飲む。',
    exampleTranslation: 'Boire de l’eau.',
    remark: null,
    kanaUsual: false,
    homograph: false,
    prerequisiteKanji: ['水'],
    furigana: [{ text: '水', reading: 'みず' }],
    nonJoyo: false,
    particleNote: null,
  },
}))

vi.mock('../../infrastructure/reference-data.ts', () => ({
  loadKanji: () => Promise.resolve([]),
  loadWords: () => Promise.resolve([WORD]),
}))

describe('searchItems', () => {
  beforeEach(async () => {
    await Promise.all(db.tables.map((table) => table.clear()))
  })

  it('gives a word its jp_fr note to edit and the notes of its other facets, named', async () => {
    await db.notes.bulkAdd([
      { cardKey: 'word:1:reading', text: 'lecture en kun' },
      { cardKey: 'word:1:jp_fr', text: 'Historique : 2026-11-01 L+' },
      { cardKey: 'word:1:jp_fr', text: 'ma note' },
      { cardKey: 'word:1:fr_jp', text: 'pas みづ' },
    ])

    const { items, total } = await searchItems('eau')

    expect(total).toBe(1)
    expect(items).toEqual([
      expect.objectContaining({
        cardKey: 'word:1:jp_fr',
        personalNote: 'ma note',
        notes: [
          'Historique : 2026-11-01 L+',
          'Français → japonais : pas みづ',
          'Lecture : lecture en kun',
        ],
        status: 'new',
      }),
    ])
  })
})
