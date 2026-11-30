import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { kanjiChoices, wordChoices } from '../../src/domain/learning/multiple-choice.ts'
import { buildWords } from '../../src/domain/reference/word.ts'
import {
  addFrenchMeanings,
  parseFrenchMeanings,
  parseKanjiJsonl,
  parseWordsCsv,
} from '../reference-sources.ts'

const HEADER =
  'Rang,Mot (kanji),Lecture (kana),Catégorie,Traduction (FR),Exemple (JP),Traduction de l’exemple (FR),Remarque,Fréquence (par million)'

/** A valid CSV of 2000 words; `lines` replaces the first rows. */
function csv(...lines: string[]): string {
  const filler = Array.from(
    { length: 2000 },
    (_, index) => `${index + 1},,の,particule,de,例,ex,,1.0`,
  )
  return [HEADER, ...lines, ...filler.slice(lines.length)].join('\r\n') + '\r\n'
}

const META = '{"t":"meta","count":1}'
const KANJI = {
  t: 'k',
  c: '人',
  strokes: 2,
  jlpt: 'N5',
  freq: 5,
  parts: ['人'],
  mean: { en: ['person'], fr: ['personne'] },
  on: ['ジン'],
  kun: ['ひと'],
}

function jsonl(...lines: object[]): string {
  return [META, ...lines.map((line) => JSON.stringify(line))].join('\n') + '\n'
}

describe('parseWordsCsv', () => {
  it('reads quoted fields containing commas', () => {
    const [word] = parseWordsCsv(
      csv('1,人,ひと,nom,"personne, gens",人だ。,"Une personne, oui.",,10.5'),
    )
    expect(word).toEqual({
      rank: 1,
      kanjiForm: '人',
      reading: 'ひと',
      category: 'nom',
      translation: 'personne, gens',
      example: '人だ。',
      exampleTranslation: 'Une personne, oui.',
      remark: null,
    })
  })

  it('reads escaped quotes, an empty kanji form and the kana remark', () => {
    const [word] = parseWordsCsv(csv('1,,する,verbe,"faire ""ça""",例,ex,Écrit surtout en kana,1'))
    expect(word).toMatchObject({
      kanjiForm: null,
      translation: 'faire "ça"',
      remark: 'Écrit surtout en kana',
    })
  })

  it('returns the words by rank', () => {
    const words = parseWordsCsv(csv('2,,に,particule,à,例,ex,,1', '1,,の,particule,de,例,ex,,1'))
    expect(words.slice(0, 2).map((word) => word.rank)).toEqual([1, 2])
  })

  it.each([
    ['a wrong header', csv().replace('Rang', 'Rank'), 'line 1: expected the header'],
    ['a missing column', csv('1,,の,particule,de,例,ex,1.0'), 'line 2: expected 9 columns, got 8'],
    [
      'an empty required field',
      csv('1,,,particule,de,例,ex,,1'),
      'column "Lecture (kana)" is empty',
    ],
    ['an invalid rank', csv('x,,の,particule,de,例,ex,,1'), 'line 2: invalid rank "x"'],
    ['an unknown remark', csv('1,,の,particule,de,例,ex,Rare,1'), 'unknown remark "Rare"'],
    ['an unterminated quote', csv('1,,の,particule,"de,例,ex,,1'), 'unterminated quoted field'],
    [
      'a quote inside an unquoted field',
      csv('1,,の,particule,d"e,例,ex,,1'),
      'quote inside an unquoted field',
    ],
    [
      'text after a closing quote',
      csv('1,,の,particule,"d"e,例,ex,,1'),
      'text after a closing quote',
    ],
    [
      'surrounding spaces',
      csv('1,人 ,ひと,nom,de,例,ex,,1'),
      'column "Mot (kanji)" has surrounding spaces',
    ],
    ['a duplicate rank', csv('2,,の,particule,de,例,ex,,1'), 'rank 1 is missing or duplicated'],
    ['a missing word', csv().replace(/\r\n2000,.*\r\n$/, '\r\n'), 'expected 2000 words, got 1999'],
  ])('rejects %s', (_, text, message) => {
    expect(() => parseWordsCsv(text)).toThrow(message)
  })
})

describe('parseKanjiJsonl', () => {
  it('reads a kanji with its French meanings', () => {
    expect(parseKanjiJsonl(jsonl(KANJI))).toEqual([
      {
        character: '人',
        meanings: ['personne'],
        meaningLanguage: 'fr',
        onReadings: ['ジン'],
        kunReadings: ['ひと'],
        strokeCount: 2,
        jlpt: 'N5',
        frequencyRank: 5,
        parts: ['人'],
      },
    ])
  })

  it('falls back to English meanings and fills absent fields', () => {
    const [kanji] = parseKanjiJsonl(
      jsonl({ t: 'k', c: '人', strokes: 2, mean: { en: ['person'] } }),
    )
    expect(kanji).toMatchObject({
      meanings: ['person'],
      meaningLanguage: 'en',
      onReadings: [],
      kunReadings: [],
      jlpt: null,
      frequencyRank: null,
      parts: [],
    })
  })

  it('skips non-jōyō frequency lines', () => {
    expect(parseKanjiJsonl(jsonl(KANJI, { t: 'f', c: '伊', rank: 703 }))).toHaveLength(1)
  })

  it.each([
    [
      'a missing meta line',
      jsonl(KANJI).replace(`${META}\n`, ''),
      'line 1: expected the meta block',
    ],
    ['invalid JSON', jsonl(KANJI).replace('"c"', 'c'), 'line 2:'],
    ['an unknown line type', jsonl(KANJI, { t: 'x' }), 'line 3: unknown line type "x"'],
    ['a kanji count off the meta', jsonl(KANJI, { ...KANJI, c: '大' }), 'expected 1 kanji'],
    ['a multi-character c', jsonl({ ...KANJI, c: '人人' }), 'c must be a single character'],
    [
      'a missing stroke count',
      jsonl({ ...KANJI, strokes: undefined }),
      'strokes must be a positive integer',
    ],
    ['no English meaning', jsonl({ ...KANJI, mean: { fr: ['personne'] } }), 'mean.en is required'],
    ['an unknown JLPT level', jsonl({ ...KANJI, jlpt: 'N6' }), 'jlpt must be one of'],
    [
      'readings that are not strings',
      jsonl({ ...KANJI, on: [1] }),
      'on must be an array of strings',
    ],
  ])('rejects %s', (_, text, message) => {
    expect(() => parseKanjiJsonl(text)).toThrow(message)
  })

  it('rejects a duplicate kanji', () => {
    const text = jsonl(KANJI, KANJI).replace('"count":1', '"count":2')
    expect(() => parseKanjiJsonl(text)).toThrow('duplicate kanji character')
  })
})

describe('parseFrenchMeanings', () => {
  it('reads the French meanings of each kanji', () => {
    expect(parseFrenchMeanings('{"人":["personne","gens"]}')).toEqual(
      new Map([['人', ['personne', 'gens']]]),
    )
  })

  it.each([
    ['invalid JSON', '{', 'JSON'],
    ['a non-object', '[]', 'the translations must be an object'],
    ['a multi-character key', '{"人人":["personne"]}', 'must be a single character'],
    ['meanings that are not strings', '{"人":[1]}', '人 must be an array of strings'],
    ['no meaning', '{"人":[]}', '人 has no meaning'],
    ['an empty meaning', '{"人":["personne",""]}', '人: empty meaning or surrounding spaces'],
    ['a leading space', '{"人":[" personne"]}', '人: empty meaning or surrounding spaces'],
    ['a trailing space', '{"人":["personne "]}', '人: empty meaning or surrounding spaces'],
  ])('rejects %s', (_, text, message) => {
    expect(() => parseFrenchMeanings(text)).toThrow(message)
  })
})

describe('addFrenchMeanings', () => {
  const english = parseKanjiJsonl(
    jsonl({ t: 'k', c: '大', strokes: 3, mean: { en: ['big'] } }, { ...KANJI, c: '人' }).replace(
      '"count":1',
      '"count":2',
    ),
  )

  it('gives French meanings to the kanji that only have English ones', () => {
    const [big, person] = addFrenchMeanings(english, new Map([['大', ['grand']]]))
    expect(big).toMatchObject({ character: '大', meanings: ['grand'], meaningLanguage: 'fr' })
    expect(person).toMatchObject({ meanings: ['personne'], meaningLanguage: 'fr' })
  })

  it.each([
    ['a kanji left in English', new Map(), 'no French meaning for 1 kanji: 大'],
    [
      'an unknown kanji',
      new Map([
        ['大', ['grand']],
        ['猫', ['chat']],
      ]),
      'unknown kanji 猫',
    ],
    [
      'a kanji that already has French meanings',
      new Map([
        ['大', ['grand']],
        ['人', ['humain']],
      ]),
      '人 already has French meanings',
    ],
  ])('rejects %s', (_, frenchMeanings, message) => {
    expect(() => addFrenchMeanings(english, frenchMeanings)).toThrow(message)
  })
})

describe('the real sources', () => {
  const read = (file: string) => readFileSync(new URL(`../../${file}`, import.meta.url), 'utf8')

  const translations = read('kanji-meanings-fr.json')
  const frenchMeanings = parseFrenchMeanings(translations)
  const kanji = addFrenchMeanings(parseKanjiJsonl(read('joyo-kanji.jsonl')), frenchMeanings)
  const joyo = new Set(kanji.map((entry) => entry.character))
  const words = buildWords(parseWordsCsv(read('japonais_2000_mots_frequents.csv')), joyo)

  it('translate each kanji once: JSON.parse silently keeps the last duplicate key', () => {
    expect(translations.match(/^ {2}"/gmu)).toHaveLength(frenchMeanings.size)
  })

  it('give French meanings to every kanji', () => {
    expect(kanji.filter((entry) => entry.meaningLanguage !== 'fr')).toEqual([])
  })

  it('build every word, furigana included, and flag the 8 non-jōyō words', () => {
    expect(words.filter((word) => word.nonJoyo).map((word) => word.kanjiForm)).toEqual([
      '嬉しい',
      '嘘',
      '噂',
      '喧嘩',
      '叩く',
      '噛む',
      '揃う',
      '舐める',
    ])
  })

  // A data change leaving an item without 3 wrong choices fails here, not in a session (D66).
  it('give every kanji and every word 4 distinct choices', () => {
    for (const entry of kanji) {
      expect(new Set(kanjiChoices(entry, kanji, Math.random).choices).size).toBe(4)
    }
    for (const word of words) {
      expect(new Set(wordChoices(word, words, Math.random).choices).size).toBe(4)
    }
  })
})
