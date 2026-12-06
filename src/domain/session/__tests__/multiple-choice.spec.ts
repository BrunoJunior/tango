import { describe, expect, it } from 'vitest'
import type { KanjiEntry } from '../../reference/kanji.ts'
import type { Word } from '../../reference/word.ts'
import { japaneseChoices, kanjiChoices, readingChoices, wordChoices } from '../multiple-choice.ts'

type ChoiceKanji = Pick<KanjiEntry, 'meanings' | 'jlpt' | 'parts'>
type ChoiceWord = Pick<Word, 'translation' | 'category'>
type JapaneseWord = Pick<
  Word,
  'translation' | 'category' | 'kanjiForm' | 'reading' | 'kanaUsual' | 'homograph' | 'nonJoyo'
>

type ReadingWord = Pick<Word, 'reading' | 'prerequisiteKanji'>

// Each draw keeps its position: the pool stays in its order, the right answer comes first.
const KEEP_ORDER = () => 0.999

/** A reproducible random source in (0, 1) (Park-Miller). */
function seededRandom(): () => number {
  let seed = 1
  return () => {
    seed = (seed * 16807) % 2147483647
    return seed / 2147483647
  }
}

const part = (glyph: string, meaning = glyph) => ({ glyph, meaning })

function kanji(meanings: string[], fields: Partial<ChoiceKanji> = {}): ChoiceKanji {
  return { meanings, jlpt: 'N3', parts: [], ...fields }
}

function word(translation: string, category = 'nom'): ChoiceWord {
  return { translation, category }
}

describe('kanjiChoices', () => {
  const answer = kanji(['avoir', 'tenir'], { parts: [part('寸'), part('土'), part('扎')] })

  it('offers the meanings of the kanji and 3 others, each as one text', () => {
    const pool = [answer, kanji(['un']), kanji(['deux', 'second']), kanji(['trois'])]

    expect(kanjiChoices(answer, pool, KEEP_ORDER)).toEqual({
      answer: 'avoir, tenir',
      choices: ['avoir, tenir', 'un', 'deux, second', 'trois'],
    })
  })

  it('does not count parts sharing a glyph but not a meaning as shared (阝)', () => {
    const hill = kanji(['hill'], { parts: [part('阝', 'colline')] })
    const village = kanji(['village'], { jlpt: 'N1', parts: [part('阝', 'village')] })
    const others = Array.from({ length: 10 }, (_, index) => kanji([`other ${index}`]))
    const pool = [hill, village, ...others]

    // Counting the glyph alone, the village would be among the 10 closest: it is the 11th.
    expect(kanjiChoices(hill, pool, KEEP_ORDER).choices).not.toContain('village')
  })

  it('prefers the kanji sharing the most parts, then the same JLPT level, then any', () => {
    const pool = [
      kanji(['other level'], { jlpt: 'N1' }),
      kanji(['same level']),
      kanji(['one part'], { parts: [part('木'), part('寸')] }),
      answer,
      kanji(['two parts'], { parts: [part('寸'), part('土')] }),
    ]

    expect(kanjiChoices(answer, pool, KEEP_ORDER).choices).toEqual([
      'avoir, tenir',
      'two parts',
      'one part',
      'same level',
    ])
  })

  it('draws the wrong choices among the 10 closest kanji sharing no meaning', () => {
    // Kanji n shares 13 - n parts with the answer: a strict ranking, closest first.
    const parts = Array.from({ length: 13 }, (_, index) => part(`p${index}`))
    const answer = kanji(['avoir'], { parts })
    const ranked = Array.from({ length: 12 }, (_, index) =>
      kanji([`rang ${index + 1}`], { parts: parts.slice(0, 12 - index) }),
    )
    const pool = [answer, kanji(['avoir', 'posséder'], { parts }), ...ranked]
    const random = seededRandom()

    const drawn = new Set(
      Array.from({ length: 100 }, () => kanjiChoices(answer, pool, random).choices).flat(),
    )

    expect([...drawn].sort()).toEqual(
      ['avoir', ...ranked.slice(0, 10).map(({ meanings }) => meanings.join(', '))].sort(),
    )
  })

  it('breaks ties at random, so that every equally close kanji can be drawn', () => {
    const pool = Array.from({ length: 12 }, (_, index) => kanji([`sens ${index + 1}`]))
    const random = seededRandom()

    const drawn = new Set(
      Array.from({ length: 100 }, () => kanjiChoices(answer, pool, random).choices).flat(),
    )

    expect(drawn.size).toBe(13)
  })

  it('completes with the next candidates when the 10 closest share a meaning', () => {
    const pool = [
      ...Array.from({ length: 10 }, (_, index) =>
        kanji(['un', `sens ${index + 1}`], { parts: [part('寸')] }),
      ),
      kanji(['deux']),
      kanji(['trois']),
    ]

    expect(kanjiChoices(answer, pool, KEEP_ORDER).choices).toEqual([
      'avoir, tenir',
      'un, sens 1',
      'deux',
      'trois',
    ])
  })

  it('counts kanji without JLPT level as one level', () => {
    const unleveled = kanji(['clé'], { jlpt: null })
    const pool = [kanji(['a']), kanji(['b']), kanji(['c'], { jlpt: null }), unleveled]

    expect(kanjiChoices(unleveled, pool, KEEP_ORDER).choices.slice(1)).toEqual(['c', 'a', 'b'])
  })

  it('leaves out a kanji sharing a meaning with the answer, ignoring case and parentheses', () => {
    const pool = [
      kanji(['Tenir (fermement)', 'serrer']),
      kanji(['posséder', 'avoir']),
      kanji(['un']),
      kanji(['deux']),
      kanji(['trois']),
    ]

    expect(kanjiChoices(answer, pool, KEEP_ORDER).choices).toEqual([
      'avoir, tenir',
      'un',
      'deux',
      'trois',
    ])
  })

  it('never offers two choices sharing a meaning', () => {
    const pool = [kanji(['un']), kanji(['premier', 'un']), kanji(['deux']), kanji(['trois'])]

    expect(kanjiChoices(answer, pool, KEEP_ORDER).choices).toEqual([
      'avoir, tenir',
      'un',
      'deux',
      'trois',
    ])
  })

  it('shuffles the choices with the random source', () => {
    const pool = [kanji(['un']), kanji(['deux']), kanji(['trois'])]

    const { choices } = kanjiChoices(answer, pool, () => 0)

    expect(choices).toHaveLength(4)
    expect(choices[0]).not.toBe('avoir, tenir')
    expect(choices).toContain('avoir, tenir')
  })

  it('fails without 3 wrong choices', () => {
    const pool = [kanji(['un']), kanji(['deux']), kanji(['avoir'])]

    expect(() => kanjiChoices(answer, pool, KEEP_ORDER)).toThrow(
      'Only 2 wrong choices for "avoir, tenir"',
    )
  })
})

describe('wordChoices', () => {
  it('prefers the translations of words of the same category, then any word', () => {
    const answer = word('faire ; pratiquer', 'verbe irrégulier')
    const pool = [
      word('maison'),
      word('venir', 'verbe irrégulier'),
      answer,
      word('chat'),
      word('aller', 'verbe irrégulier'),
    ]

    expect(wordChoices(answer, pool, KEEP_ORDER)).toEqual({
      answer: 'faire ; pratiquer',
      choices: ['faire ; pratiquer', 'venir', 'aller', 'maison'],
    })
  })

  it('breaks ties at random, so that every word of the category can be drawn', () => {
    const pool = Array.from({ length: 12 }, (_, index) => word(`mot ${index + 1}`))
    const random = seededRandom()

    const drawn = new Set(
      Array.from({ length: 100 }, () => wordChoices(word('faire'), pool, random).choices).flat(),
    )

    expect(drawn.size).toBe(13)
  })

  it('splits a translation on semicolons and commas to find shared meanings', () => {
    const answer = word('bon, bien')
    const pool = [
      word('bien (adverbe) ; très'),
      word('pratiquer ; Bon'),
      word('chat'),
      word('chien'),
      word('maison'),
    ]

    expect(wordChoices(answer, pool, KEEP_ORDER).choices).toEqual([
      'bon, bien',
      'chat',
      'chien',
      'maison',
    ])
  })

  it('also splits a translation on colons, so that two copulas are not offered together', () => {
    const answer = word('copule : être (style neutre)', 'copule')
    const pool = [
      word('copule polie : être', 'copule'),
      word('chat'),
      word('chien'),
      word('maison'),
    ]

    expect(wordChoices(answer, pool, KEEP_ORDER).choices).toEqual([
      'copule : être (style neutre)',
      'chat',
      'chien',
      'maison',
    ])
  })
})

describe('japaneseChoices', () => {
  function japanese(
    kanjiForm: string | null,
    reading: string,
    translation: string,
    category = 'nom',
  ): JapaneseWord {
    return {
      kanjiForm,
      reading,
      translation,
      category,
      kanaUsual: kanjiForm === null,
      homograph: false,
      nonJoyo: false,
    }
  }

  it('offers the written word and 3 other words, those of the same category first', () => {
    const answer = japanese('見る', 'みる', 'voir, regarder', 'verbe (ichidan)')
    const pool = [
      japanese('家', 'いえ', 'maison'),
      japanese('出る', 'でる', 'sortir', 'verbe (ichidan)'),
      answer,
      japanese('猫', 'ねこ', 'chat'),
      japanese('居る', 'いる', 'être', 'verbe (ichidan)'),
    ]

    expect(japaneseChoices(answer, pool, KEEP_ORDER)).toEqual({
      answer: '見る',
      choices: ['見る', '出る', '居る', '家'],
    })
  })

  it('leaves out a word sharing a meaning with the answer, which would be right too', () => {
    const answer = japanese('子', 'こ', 'enfant')
    const pool = [
      japanese('子供', 'こども', 'enfant'),
      japanese('犬', 'いぬ', 'chien'),
      japanese('猫', 'ねこ', 'chat'),
      japanese('家', 'いえ', 'maison'),
    ]

    expect(japaneseChoices(answer, pool, KEEP_ORDER).choices).toEqual(['子', '犬', '猫', '家'])
  })

  it('never offers two choices written the same', () => {
    const answer = japanese(null, 'かける', 'accrocher')
    const pool = [
      japanese(null, 'かける', 'manquer'),
      japanese('犬', 'いぬ', 'chien'),
      japanese('猫', 'ねこ', 'chat'),
      japanese('家', 'いえ', 'maison'),
    ]

    expect(japaneseChoices(answer, pool, KEEP_ORDER).choices).toEqual(['かける', '犬', '猫', '家'])
  })
})

describe('readingChoices', () => {
  /** A word written in the given jōyō kanji; none for a kana word. */
  function written(reading: string, prerequisiteKanji: string[] = ['他']): ReadingWord {
    return { reading, prerequisiteKanji }
  }

  it('offers the reading and 3 others, of the same length first, then sharing the most kanji', () => {
    const answer = written('にほんじん', ['日', '本', '人'])
    const pool = [
      written('ねこ'),
      written('あいうえ'),
      written('にちじ', ['日', '時']),
      answer,
      written('かきくけこ'),
      written('ほんじつ', ['本', '日']),
      written('にほんしき', ['日', '本', '式']),
    ]

    expect(readingChoices(answer, pool, KEEP_ORDER)).toEqual({
      answer: 'にほんじん',
      choices: ['にほんじん', 'にほんしき', 'かきくけこ', 'ほんじつ'],
    })
  })

  it('never offers the reading of another word read the same, which would be right too', () => {
    const answer = written('はし', ['橋'])
    const pool = [
      answer,
      written('はし', ['箸']),
      written('いぬ'),
      written('ねこ'),
      written('いえ'),
    ]

    expect(readingChoices(answer, pool, KEEP_ORDER).choices).toEqual([
      'はし',
      'いぬ',
      'ねこ',
      'いえ',
    ])
  })

  it('offers the reading of another word written the same, a homograph', () => {
    const answer = written('ひと', ['人'])
    const pool = [answer, written('いぬ'), written('ねこ'), written('にん', ['人'])]

    expect(readingChoices(answer, pool, KEEP_ORDER).choices).toEqual([
      'ひと',
      'にん',
      'いぬ',
      'ねこ',
    ])
  })

  it('leaves out the kana words, which have no reading to learn', () => {
    const answer = written('いぬ', ['犬'])
    const pool = [written('ここ', []), answer, written('ねこ'), written('いえ'), written('うみ')]

    expect(readingChoices(answer, pool, KEEP_ORDER).choices).toEqual([
      'いぬ',
      'ねこ',
      'いえ',
      'うみ',
    ])
  })
})
