import { describe, expect, it } from 'vitest'
import type { Kanji } from '../../domain/reference/kanji.ts'
import type { Word } from '../../domain/reference/word.ts'
import { parseKanjiList, parseWords, toKanjiFile, toWordsFile } from '../reference-format.ts'

const PAROLE = { glyph: '言', meaning: 'parole' }
const BOUCHE = { glyph: '口', meaning: 'bouche' }

const IU: Kanji = {
  character: '言',
  meanings: ['dire'],
  onReadings: ['ゲン', 'ゴン'],
  kunReadings: [],
  strokeCount: 7,
  jlpt: 'N4',
  frequencyRank: 83,
  parts: [PAROLE, BOUCHE],
  introductionRank: 1,
}
const KUCHI: Kanji = {
  ...IU,
  character: '口',
  meanings: ['bouche'],
  jlpt: null,
  frequencyRank: null,
  parts: [BOUCHE],
  introductionRank: 2,
}

/** A kanji file whose first kanji gets `changes` (a field of `kanji`, or the parts). */
function kanjiFile(changes: Record<string, unknown> = {}) {
  const file = toKanjiFile([IU, KUCHI])
  const { parts = file.parts, ...fields } = changes
  const kanji = Object.fromEntries(
    Object.entries(file.kanji).map(([field, column]) => [
      field,
      field in fields ? [fields[field], ...column.slice(1)] : column,
    ]),
  )
  return { parts, kanji }
}

function errorChain(run: () => unknown): string {
  try {
    run()
  } catch (error) {
    const messages: string[] = []
    for (let current: unknown = error; current instanceof Error; current = current.cause) {
      messages.push(current.message)
    }
    return messages.join(' / ')
  }
  throw new Error('expected an error')
}

describe('toKanjiFile', () => {
  it('writes the parts once and one array per field the quiz uses', () => {
    expect(toKanjiFile([IU, KUCHI])).toEqual({
      parts: [PAROLE, BOUCHE],
      kanji: {
        character: ['言', '口'],
        meanings: [['dire'], ['bouche']],
        onReadings: [
          ['ゲン', 'ゴン'],
          ['ゲン', 'ゴン'],
        ],
        kunReadings: [[], []],
        strokeCount: [7, 7],
        jlpt: ['N4', null],
        partIndexes: [[0, 1], [1]],
      },
    })
  })

  it('refuses kanji out of learning order: the rank is written as the position', () => {
    expect(() => toKanjiFile([KUCHI, IU])).toThrow('expected rank 1 at position 1')
  })
})

describe('parseKanjiList', () => {
  it('reads back the kanji the quiz uses, the rank from the position', () => {
    // toEqual ignores undefined fields: frequencyRank is the only one the file leaves out.
    const quizKanji = (entry: Kanji) => ({ ...entry, frequencyRank: undefined })
    expect(parseKanjiList(kanjiFile())).toEqual([quizKanji(IU), quizKanji(KUCHI)])
  })

  it('accepts a kanji without JLPT level or parts', () => {
    expect(parseKanjiList(kanjiFile({ jlpt: null, partIndexes: [] }))[0]).toMatchObject({
      jlpt: null,
      parts: [],
    })
  })

  it.each([null, [], 'x'])('rejects anything but an object (%j)', (data) => {
    expect(errorChain(() => parseKanjiList(data))).toBe(
      'Invalid kanji reference data / expected an object',
    )
  })

  it.each([
    ['no kanji', { parts: [], kanji: {} }, 'kanji.character: expected an array'],
    [
      'arrays of different lengths',
      { ...kanjiFile(), kanji: { ...kanjiFile().kanji, jlpt: ['N4'] } },
      'kanji: expected non-empty arrays of the same length',
    ],
    ['an empty part', kanjiFile({ parts: [{ glyph: '', meaning: 'parole' }] }), 'parts.glyph'],
    ['a part without meaning', kanjiFile({ parts: [{ glyph: '言' }] }), 'parts.meaning'],
  ])('rejects %s', (_, data, message) => {
    expect(errorChain(() => parseKanjiList(data))).toContain(message)
  })

  it.each([
    ['a missing character', { character: undefined }, 'character'],
    ['an empty character', { character: '' }, 'character'],
    ['no meaning', { meanings: [] }, 'meanings'],
    ['a non-string meaning', { meanings: [1] }, 'meanings'],
    ['missing readings', { onReadings: undefined }, 'onReadings'],
    ['an empty reading', { kunReadings: [''] }, 'kunReadings'],
    ['a fractional stroke count', { strokeCount: 1.5 }, 'strokeCount'],
    ['an unknown JLPT level', { jlpt: 'N6' }, 'jlpt'],
    ['missing parts', { partIndexes: undefined }, 'partIndexes'],
    ['a part index out of the parts', { partIndexes: [2] }, 'partIndexes'],
    ['a fractional part index', { partIndexes: [0.5] }, 'partIndexes'],
  ])('rejects %s and says where', (_, changes, field) => {
    const message = errorChain(() => parseKanjiList(kanjiFile(changes)))

    expect(message).toContain('at index 0')
    expect(message).toContain(field)
  })
})

describe('parseWords', () => {
  const joyo = new Set(['言'])
  const iu: Word = {
    rank: 1,
    kanjiForm: '言う',
    reading: 'いう',
    category: 'verbe (godan)',
    translation: 'dire',
    example: '何と言いますか。',
    exampleTranslation: 'Comment dit-on ?',
    remark: null,
    kanaUsual: false,
    homograph: false,
    prerequisiteKanji: ['言'],
    furigana: [{ text: '言', reading: 'い' }, { text: 'う' }],
    nonJoyo: false,
    particleNote: null,
  }
  const no: Word = {
    ...iu,
    rank: 2,
    kanjiForm: null,
    reading: 'の',
    category: 'particule',
    prerequisiteKanji: [],
    furigana: null,
    particleNote: {
      rank: 2,
      particle: 'の',
      role: 'Relie deux noms.',
      examples: [{ japanese: '私の本です。', french: 'C’est mon livre.' }],
    },
  }
  const file = toWordsFile([iu, no])
  /** The words file whose first row gets `changes`. */
  const withRow = (changes: Record<string, unknown>) => ({
    ...file,
    rows: Object.fromEntries(
      Object.entries(file.rows).map(([field, column]) => [
        field,
        field in changes ? [changes[field], ...column.slice(1)] : column,
      ]),
    ),
  })
  const withNote = (changes: Record<string, unknown>) => ({
    ...file,
    particleNotes: [{ ...no.particleNote, ...changes }],
  })

  it('writes the CSV rows, one array per field, and the particle notes', () => {
    expect(file).toEqual({
      rows: {
        kanjiForm: ['言う', null],
        reading: ['いう', 'の'],
        category: ['verbe (godan)', 'particule'],
        translation: ['dire', 'dire'],
        example: ['何と言いますか。', '何と言いますか。'],
        exampleTranslation: ['Comment dit-on ?', 'Comment dit-on ?'],
        remark: [null, null],
      },
      particleNotes: [no.particleNote],
    })
  })

  it('reads back every field of a word, the rank from the position, the rest built', () => {
    expect(parseWords(file, joyo)).toEqual([iu, no])
  })

  it('refuses words out of rank order: the rank is written as the position', () => {
    expect(() => toWordsFile([no, iu])).toThrow('expected rank 1 at position 1')
  })

  it.each([null, [], 'x'])('rejects anything but an object (%j)', (data) => {
    expect(errorChain(() => parseWords(data, joyo))).toBe(
      'Invalid word reference data / expected an object',
    )
  })

  it.each([
    ['an empty kanji form', { kanjiForm: '' }, 'kanjiForm: expected a non-empty string'],
    ['a missing reading', { reading: undefined }, 'reading: expected a non-empty string'],
    ['a missing category', { category: undefined }, 'category: expected a non-empty string'],
    ['an empty example', { example: '' }, 'example: expected a non-empty string'],
    ['an empty remark', { remark: '' }, 'remark: expected a non-empty string'],
  ])('rejects %s', (_case, changes, message) => {
    expect(errorChain(() => parseWords(withRow(changes), joyo))).toBe(
      `Invalid word reference data / at index 0 / ${message}`,
    )
  })

  it.each([
    [
      'missing particle notes',
      { ...file, particleNotes: undefined },
      'particleNotes: expected an array',
    ],
    [
      'a particle note without example',
      withNote({ examples: [] }),
      'particleNotes.examples: expected a non-empty array',
    ],
    [
      'an example without translation',
      withNote({ examples: [{ japanese: '例' }] }),
      'particleNotes.examples.french: expected a non-empty string',
    ],
    ['an empty role', withNote({ role: '' }), 'particleNotes.role: expected a non-empty string'],
    ['a note of a word that is no particle', withNote({ rank: 1 }), 'is not a particle'],
  ])('rejects %s', (_case, data, message) => {
    expect(errorChain(() => parseWords(data, joyo))).toContain(message)
  })
})
