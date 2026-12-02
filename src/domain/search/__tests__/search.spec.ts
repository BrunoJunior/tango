import { describe, expect, it } from 'vitest'
import { SEARCH_RESULT_CAP, search } from '../search.ts'

interface TestKanji {
  character: string
  meanings: string[]
  onReadings: string[]
  kunReadings: string[]
  introductionRank: number
}

interface TestWord {
  rank: number
  kanjiForm: string | null
  reading: string
  translation: string
}

function kanji(
  character: string,
  introductionRank: number,
  fields: Partial<TestKanji> = {},
): TestKanji {
  return { character, meanings: [], onReadings: [], kunReadings: [], introductionRank, ...fields }
}

function word(
  rank: number,
  kanjiForm: string | null,
  reading: string,
  translation: string,
): TestWord {
  return { rank, kanjiForm, reading, translation }
}

const KANJI = [
  kanji('水', 2, { meanings: ['eau'], onReadings: ['スイ'], kunReadings: ['みず', 'みず-'] }),
  kanji('食', 1, {
    meanings: ['manger', 'nourriture'],
    onReadings: ['ショク', 'ジキ'],
    kunReadings: ['く.う', 'た.べる'],
  }),
  kanji('付', 3, { meanings: ['attacher'], onReadings: ['フ'], kunReadings: ['-づ.け'] }),
]

const WORDS = [
  word(5, '水曜日', 'すいようび', 'mercredi'),
  word(1, '食べる', 'たべる', 'manger'),
  word(3, '水', 'みず', 'eau'),
  word(2, '食べ物', 'たべもの', 'nourriture (aliment)'),
  word(4, null, 'テレビ', 'télévision'),
  word(6, '香水', 'こうすい', 'parfum ; eau de toilette'),
  word(7, '水着', 'みずぎ', 'Maillot de bain'),
  word(8, '本', 'ほん', 'livre ; (compteur d’objets longs)'),
]

/** The results, each named by its kanji character or its word rank. */
function found(query: string): string[] {
  return search(query, KANJI, WORDS).items.map((item) =>
    item.kind === 'kanji' ? item.kanji.character : `word ${item.word.rank}`,
  )
}

describe('search', () => {
  it('gives the kanji typed alone first, then the words of exact, prefix, then inner form', () => {
    expect(found('水')).toEqual(['水', 'word 3', 'word 5', 'word 7', 'word 6'])
  })

  it('matches French meanings and translations without case, accents or details', () => {
    expect(found('EAU')).toEqual(['word 3', '水', 'word 6'])
    expect(found('television')).toEqual(['word 4'])
    expect(found('maillot')).toEqual(['word 7'])
    expect(found('ＥＡＵ')).toEqual(found('eau'))
  })

  it('matches the details in brackets, but only as containing the query', () => {
    expect(found('aliment')).toEqual(['word 2'])
    expect(found('compteur')).toEqual(['word 8'])
    expect(found('nourriture')).toEqual(['word 2', '食'])
  })

  it('orders words before kanji within a rank, words by CSV rank, kanji by learning order', () => {
    expect(found('a')).toEqual(['付', 'word 1', 'word 2', 'word 3', 'word 6', 'word 7', '食', '水'])
    expect(found('n')).toEqual(['word 2', '食', 'word 1', 'word 4', 'word 7', 'word 8'])
  })

  it('matches readings with hiragana and katakana alike, okurigana dots and 〜 ignored', () => {
    expect(found('たべる')).toEqual(['word 1', '食'])
    expect(found('ショク')).toEqual(['食'])
    expect(found('しょく')).toEqual(['食'])
    expect(found('ﾀﾍﾞﾙ')).toEqual(['word 1', '食'])
    expect(found('〜づけ')).toEqual(['付'])
    expect(found('スイ')).toEqual(['水', 'word 5', 'word 6'])
  })

  it('matches a mixed input against word forms and readings only', () => {
    expect(found('食べ')).toEqual(['word 1', 'word 2'])
    expect(found('水曜日')).toEqual(['word 5'])
  })

  it('finds nothing for a blank query or a query of punctuation only', () => {
    expect(search('  ', KANJI, WORDS)).toEqual({ items: [], total: 0 })
    expect(search('…', KANJI, WORDS)).toEqual({ items: [], total: 0 })
  })

  it('gives each kanji its meaning card and each word its jp_fr card', () => {
    const [first, second] = search('水', KANJI, WORDS).items
    expect(first).toMatchObject({ kind: 'kanji', cardKey: 'kanji:水:meaning' })
    expect(second).toMatchObject({ kind: 'word', facet: 'jp_fr', cardKey: 'word:3:jp_fr' })
  })

  it(`keeps the first ${SEARCH_RESULT_CAP} results and counts them all`, () => {
    const many = Array.from({ length: 60 }, (_, index) => word(index + 1, null, 'あ', 'a'))
    const results = search('a', [], many)
    expect(results.total).toBe(60)
    expect(results.items).toHaveLength(SEARCH_RESULT_CAP)
    expect(results.items.at(-1)).toMatchObject({ word: { rank: SEARCH_RESULT_CAP } })
  })
})
