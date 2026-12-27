import { describe, expect, it } from 'vitest'
import type { Card } from '../../card/card.ts'
import {
  kanjiMeaningCardKey,
  wordFrJpCardKey,
  wordJpFrCardKey,
  wordReadingCardKey,
} from '../../card/card-key.ts'
import {
  completionFacetName,
  completionPercent,
  completionPercentText,
  completionText,
  facetCompletion,
  facetGrid,
  jlptCompletion,
  jlptKanjiGrid,
  jlptLevelName,
  ringBounds,
} from '../completion.ts'
import type { Rating } from '../../card/review.ts'

function card(cardKey: string, stability: number, lastRating: Rating = 'Good'): Card {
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
    lastRating,
  }
}

function kanjiCard(character: string, stability: number, lastRating?: Rating): Card {
  return card(kanjiMeaningCardKey(character), stability, lastRating)
}

const KANJI = [
  { character: '人', jlpt: 'N5' },
  { character: '見', jlpt: 'N5' },
  { character: '日', jlpt: 'N5' },
  { character: '働', jlpt: 'N4' },
  { character: '的', jlpt: null },
] as const

describe('jlptCompletion', () => {
  it('gives every level from N5 to N1, then the kanji without a level, even when empty', () => {
    expect(jlptCompletion(KANJI, [])).toEqual([
      { level: 'N5', inProgress: 0, known: 0, mastered: 0, total: 3 },
      { level: 'N4', inProgress: 0, known: 0, mastered: 0, total: 1 },
      { level: 'N3', inProgress: 0, known: 0, mastered: 0, total: 0 },
      { level: 'N2', inProgress: 0, known: 0, mastered: 0, total: 0 },
      { level: 'N1', inProgress: 0, known: 0, mastered: 0, total: 0 },
      { level: null, inProgress: 0, known: 0, mastered: 0, total: 1 },
    ])
  })

  it('counts the kanji in progress, known and mastered apart', () => {
    const cards = [
      kanjiCard('人', 7),
      kanjiCard('見', 21),
      kanjiCard('日', 6.9),
      kanjiCard('的', 30),
    ]

    const [n5, , , , , withoutLevel] = jlptCompletion(KANJI, cards)

    expect(n5).toEqual({ level: 'N5', inProgress: 1, known: 1, mastered: 1, total: 3 })
    expect(withoutLevel).toEqual({ level: null, inProgress: 0, known: 0, mastered: 1, total: 1 })
  })

  it('does not count a kanji whose last review was Again, whatever its stability', () => {
    const [n5] = jlptCompletion(KANJI, [kanjiCard('人', 30, 'Again')])

    expect(n5).toEqual({ level: 'N5', inProgress: 0, known: 0, mastered: 0, total: 3 })
  })

  it('ignores word cards and cards of kanji missing from the reference', () => {
    const cards = [card(wordJpFrCardKey(1), 30), kanjiCard('鬱', 30)]

    expect(
      jlptCompletion(KANJI, cards).every(
        ({ inProgress, known, mastered }) => inProgress + known + mastered === 0,
      ),
    ).toBe(true)
  })
})

describe('jlptKanjiGrid', () => {
  // Introduction ranks out of the list order, so that the sort is by rank, not by input.
  const GRID_KANJI = [
    { character: '人', jlpt: 'N5', introductionRank: 5 },
    { character: '見', jlpt: 'N5', introductionRank: 4 },
    { character: '日', jlpt: 'N5', introductionRank: 3 },
    { character: '月', jlpt: 'N5', introductionRank: 2 },
    { character: '火', jlpt: 'N5', introductionRank: 1 },
    { character: '働', jlpt: 'N4', introductionRank: 6 },
    { character: '的', jlpt: null, introductionRank: 7 },
  ] as const

  const characters = (grid: ReturnType<typeof jlptKanjiGrid>) =>
    grid.map(({ kanji }) => kanji.map(({ character }) => character))

  it('gives every level from N5 to N1, then the kanji without a level, with its completion', () => {
    const grid = jlptKanjiGrid(GRID_KANJI, [kanjiCard('人', 30)])
    expect(grid.map(({ level }) => level)).toEqual(['N5', 'N4', 'N3', 'N2', 'N1', null])
    expect(grid[0]).toMatchObject({ inProgress: 0, known: 0, mastered: 1, total: 5 })
    expect(characters(grid)).toEqual([['人', '火', '月', '日', '見'], ['働'], [], [], [], ['的']])
  })

  it('puts the mastered kanji first, then the known, the in progress, then the others', () => {
    const grid = jlptKanjiGrid(GRID_KANJI, [
      kanjiCard('火', 1),
      kanjiCard('月', 10),
      kanjiCard('見', 30),
    ])
    expect(grid[0]?.kanji).toEqual([
      { character: '見', status: 'mastered' },
      { character: '月', status: 'known' },
      { character: '火', status: 'inProgress' },
      { character: '日', status: 'new' },
      { character: '人', status: 'new' },
    ])
  })

  it('mixes the seen kanji with the new ones, by introduction rank', () => {
    const grid = jlptKanjiGrid(GRID_KANJI, [
      kanjiCard('人', 1, 'Again'),
      kanjiCard('月', 1, 'Again'),
    ])
    expect(grid[0]?.kanji).toEqual([
      { character: '火', status: 'new' },
      { character: '月', status: 'seen' },
      { character: '日', status: 'new' },
      { character: '見', status: 'new' },
      { character: '人', status: 'seen' },
    ])
  })

  it('orders kanji of the same status by introduction rank', () => {
    const grid = jlptKanjiGrid(GRID_KANJI, [kanjiCard('人', 30), kanjiCard('日', 30)])
    expect(characters(grid)[0]).toEqual(['日', '人', '火', '月', '見'])
  })

  it('ignores word cards and cards of kanji missing from the reference', () => {
    const grid = jlptKanjiGrid(GRID_KANJI, [kanjiCard('猫', 30), card(wordJpFrCardKey(1), 30)])
    expect(characters(grid).flat()).toEqual(['火', '月', '日', '見', '人', '働', '的'])
    expect(grid.every(({ known, mastered }) => known + mastered === 0)).toBe(true)
  })
})

describe('jlptLevelName', () => {
  it('names a level by itself, and the kanji without a level « Extra »', () => {
    expect(jlptLevelName('N5')).toBe('N5')
    expect(jlptLevelName(null)).toBe('Extra')
  })
})

// Words of the reference: 水 and 見る in jōyō kanji, これ in kana, without a reading to ask.
const WORDS = [
  { rank: 1, prerequisiteKanji: ['水'] },
  { rank: 2, prerequisiteKanji: ['見'] },
  { rank: 3, prerequisiteKanji: [] },
] as const

describe('facetCompletion', () => {
  it('gives the kanji meaning, then FR → JP, the reading and JP → FR, each over every item that can have it', () => {
    // FR → JP unlocks later (D101) and still counts every word: 100 % means every word.
    expect(facetCompletion(KANJI, WORDS, [])).toEqual([
      { facet: 'meaning', inProgress: 0, known: 0, mastered: 0, total: 5 },
      { facet: 'jp_fr', inProgress: 0, known: 0, mastered: 0, total: 3 },
      { facet: 'fr_jp', inProgress: 0, known: 0, mastered: 0, total: 3 },
      { facet: 'reading', inProgress: 0, known: 0, mastered: 0, total: 2 },
    ])
  })

  it('counts the items in progress, known and mastered apart, by the card of each facet', () => {
    const cards = [
      kanjiCard('人', 3),
      kanjiCard('見', 10),
      kanjiCard('的', 30),
      card(wordFrJpCardKey(1), 30),
      card(wordReadingCardKey(1), 10),
      card(wordReadingCardKey(2), 3),
      card(wordJpFrCardKey(1), 30),
      card(wordJpFrCardKey(2), 21),
      card(wordJpFrCardKey(3), 7),
    ]

    expect(facetCompletion(KANJI, WORDS, cards)).toEqual([
      { facet: 'meaning', inProgress: 1, known: 1, mastered: 1, total: 5 },
      { facet: 'jp_fr', inProgress: 0, known: 1, mastered: 2, total: 3 },
      { facet: 'fr_jp', inProgress: 0, known: 0, mastered: 1, total: 3 },
      { facet: 'reading', inProgress: 1, known: 1, mastered: 0, total: 2 },
    ])
  })

  it('does not count an item whose last review was Again, whatever its stability', () => {
    const [meaning, jpFr] = facetCompletion(KANJI, WORDS, [
      kanjiCard('人', 30, 'Again'),
      card(wordJpFrCardKey(1), 30, 'Again'),
    ])

    expect(meaning).toEqual({ facet: 'meaning', inProgress: 0, known: 0, mastered: 0, total: 5 })
    expect(jpFr).toEqual({ facet: 'jp_fr', inProgress: 0, known: 0, mastered: 0, total: 3 })
  })

  it('ignores the cards of items missing from the reference, and a reading card of a kana word', () => {
    const cards = [
      kanjiCard('鬱', 30),
      card(wordJpFrCardKey(99), 30),
      card(wordFrJpCardKey(99), 30),
      card(wordReadingCardKey(99), 30),
      card(wordReadingCardKey(3), 30),
    ]

    expect(
      facetCompletion(KANJI, WORDS, cards).every(
        ({ inProgress, known, mastered }) => inProgress + known + mastered === 0,
      ),
    ).toBe(true)
  })
})

describe('facetGrid', () => {
  // Introduction ranks and CSV ranks out of the list order, so that the sort is by rank.
  const GRID_KANJI = [
    { character: '人', introductionRank: 2 },
    { character: '見', introductionRank: 1 },
  ]
  const word = (
    rank: number,
    kanjiForm: string | null,
    reading: string,
    translation: string,
    flags: { kanaUsual?: boolean; homograph?: boolean; nonJoyo?: boolean } = {},
  ) => ({
    rank,
    kanjiForm,
    reading,
    translation,
    kanaUsual: flags.kanaUsual ?? false,
    homograph: flags.homograph ?? false,
    nonJoyo: flags.nonJoyo ?? false,
    prerequisiteKanji: kanjiForm === null || flags.nonJoyo ? [] : [kanjiForm.charAt(0)],
  })
  const GRID_WORDS = [
    word(3, '見る', 'みる', 'voir (regarder) ; regarder'),
    word(1, '人', 'ひと', 'personne, gens', { homograph: true }),
    word(2, null, 'これ', 'ceci : ce'),
  ]

  it('gives the kanji meaning grid: every kanji by introduction rank, with its completion', () => {
    expect(facetGrid('meaning', GRID_KANJI, GRID_WORDS, [kanjiCard('人', 10)])).toEqual({
      facet: 'meaning',
      inProgress: 0,
      known: 1,
      mastered: 0,
      total: 2,
      items: [
        { cardKey: kanjiMeaningCardKey('人'), text: '人', status: 'known' },
        { cardKey: kanjiMeaningCardKey('見'), text: '見', status: 'new' },
      ],
    })
  })

  it('shows a JP → FR word as its written form, by status group then CSV rank', () => {
    const grid = facetGrid('jp_fr', GRID_KANJI, GRID_WORDS, [
      card(wordJpFrCardKey(3), 30),
      card(wordJpFrCardKey(2), 1, 'Again'),
    ])
    expect(grid).toMatchObject({ facet: 'jp_fr', mastered: 1, total: 3 })
    expect(grid.items).toEqual([
      { cardKey: wordJpFrCardKey(3), text: '見る', status: 'mastered' },
      { cardKey: wordJpFrCardKey(1), text: '人（ひと）', status: 'new' },
      { cardKey: wordJpFrCardKey(2), text: 'これ', status: 'seen' },
    ])
  })

  it('shows a FR → JP word as the first meaning of its translation', () => {
    const grid = facetGrid('fr_jp', GRID_KANJI, GRID_WORDS, [card(wordFrJpCardKey(1), 3)])
    expect(grid.items.map(({ text, status }) => [text, status])).toEqual([
      ['personne', 'inProgress'],
      ['ceci', 'new'],
      ['voir', 'new'],
    ])
  })

  it('gives the reading grid over the words with a reading to ask only', () => {
    const grid = facetGrid('reading', GRID_KANJI, GRID_WORDS, [card(wordReadingCardKey(2), 30)])
    // The reading card of a kana word is ignored.
    expect(grid).toMatchObject({ total: 2, mastered: 0 })
    expect(grid.items).toEqual([
      { cardKey: wordReadingCardKey(1), text: '人（ひと）', status: 'new' },
      { cardKey: wordReadingCardKey(3), text: '見る', status: 'new' },
    ])
  })
})

describe('completionFacetName', () => {
  it('names each facet in the legend and the table, never wrapping inside a name', () => {
    expect(completionFacetName('meaning')).toBe('Kanji')
    expect(completionFacetName('fr_jp')).toBe('FR\u00a0→\u00a0JP')
    expect(completionFacetName('reading')).toBe('Lecture')
    expect(completionFacetName('jp_fr')).toBe('JP\u00a0→\u00a0FR')
  })
})

// The share filled on a ring (D119).
describe('completionPercent', () => {
  it('rounds down to the percent, so that 100 means every kanji is completed', () => {
    expect(completionPercent(65, 79)).toBe(82)
    expect(completionPercent(984, 985)).toBe(99)
    expect(completionPercent(985, 985)).toBe(100)
  })

  it('gives 0 under 1 %, and for an empty level', () => {
    expect(completionPercent(9, 985)).toBe(0)
    expect(completionPercent(0, 0)).toBe(0)
  })

  it('keeps an exact percent whole', () => {
    expect(completionPercent(7, 700)).toBe(1)
    expect(completionPercent(29, 100)).toBe(29)
  })
})

// Each shade of a ring ends where the next starts (D124).
describe('ringBounds', () => {
  it('gives cumulative bounds: the known one is the completion percent of the table', () => {
    // Rounded apart, 40 % mastered and 41 % known would fill 81 % of the ring, not 82 %.
    expect(ringBounds({ mastered: 32, known: 33, inProgress: 5, total: 79 })).toEqual({
      mastered: 40,
      known: completionPercent(65, 79),
      inProgress: 88,
    })
  })

  it('gives 0 everywhere for an empty group, and 100 once every item is in progress or better', () => {
    expect(ringBounds({ mastered: 0, known: 0, inProgress: 0, total: 0 })).toEqual({
      mastered: 0,
      known: 0,
      inProgress: 0,
    })
    expect(ringBounds({ mastered: 1, known: 1, inProgress: 1, total: 3 })).toEqual({
      mastered: 33,
      known: 66,
      inProgress: 100,
    })
  })
})

// Non-breaking spaces: « < 1 % » never wraps.
describe('completionPercentText', () => {
  it('rounds down, so that 100 % means every kanji is completed', () => {
    expect(completionPercentText(2, 79)).toBe('2\u00a0%')
    expect(completionPercentText(78, 79)).toBe('98\u00a0%')
    expect(completionPercentText(985, 985)).toBe('100\u00a0%')
    expect(completionPercentText(984, 985)).toBe('99\u00a0%')
  })

  it('shows « < 1 % » when some kanji are completed but less than 1 %', () => {
    expect(completionPercentText(3, 367)).toBe('<\u00a01\u00a0%')
    expect(completionPercentText(9, 985)).toBe('<\u00a01\u00a0%')
    expect(completionPercentText(10, 985)).toBe('1\u00a0%')
  })

  it('shows 0 % when no kanji is completed, or the level is empty', () => {
    expect(completionPercentText(0, 79)).toBe('0\u00a0%')
    expect(completionPercentText(0, 0)).toBe('0\u00a0%')
  })
})

// The table cell of a level: the completed kanji, then the shades of the ring (D124); non-breaking
// spaces keep each count with its noun, and « ; » on its line.
describe('completionText', () => {
  const level = (mastered: number, known: number, inProgress: number, total: number) => ({
    level: 'N5' as const,
    mastered,
    known,
    inProgress,
    total,
  })

  it('gives the completed kanji, of which the mastered ones, then the kanji in progress', () => {
    expect(completionText(level(45, 17, 10, 79))).toBe(
      '62 / 79 (78\u00a0%), dont 45\u00a0assimilés\u00a0; 10\u00a0en\u00a0cours',
    )
  })

  it('leaves out a part whose count is 0', () => {
    expect(completionText(level(0, 0, 0, 79))).toBe('0 / 79 (0\u00a0%)')
    expect(completionText(level(0, 0, 0, 0))).toBe('0 / 0 (0\u00a0%)')
    expect(completionText(level(0, 3, 0, 79))).toBe('3 / 79 (3\u00a0%)')
    expect(completionText(level(5, 3, 0, 79))).toBe('8 / 79 (10\u00a0%), dont 5\u00a0assimilés')
    expect(completionText(level(0, 3, 2, 79))).toBe('3 / 79 (3\u00a0%)\u00a0; 2\u00a0en\u00a0cours')
    expect(completionText(level(0, 0, 2, 79))).toBe('0 / 79 (0\u00a0%)\u00a0; 2\u00a0en\u00a0cours')
  })

  it('says « 1 assimilé » in the singular', () => {
    expect(completionText(level(1, 0, 1, 79))).toBe(
      '1 / 79 (1\u00a0%), dont 1\u00a0assimilé\u00a0; 1\u00a0en\u00a0cours',
    )
  })

  it('keeps « < 1 % » under 1 %', () => {
    expect(completionText(level(1, 0, 0, 172))).toBe(
      '1 / 172 (<\u00a01\u00a0%), dont 1\u00a0assimilé',
    )
  })
})
