import { afterEach, describe, expect, it, vi } from 'vitest'
import { parseKanjiList, parseWords } from '../reference-data.ts'

const VALID = {
  character: '言',
  meanings: ['dire'],
  onReadings: ['ゲン', 'ゴン'],
  kunReadings: [],
  strokeCount: 7,
  jlpt: 'N4',
  frequencyRank: 83,
  parts: [{ glyph: '言', meaning: 'parole' }],
  introductionRank: 1,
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

describe('parseKanjiList', () => {
  it('keeps only the fields the quiz uses', () => {
    expect(parseKanjiList([VALID])).toEqual([
      {
        character: '言',
        meanings: ['dire'],
        onReadings: ['ゲン', 'ゴン'],
        kunReadings: [],
        strokeCount: 7,
        jlpt: 'N4',
        parts: [{ glyph: '言', meaning: 'parole' }],
        introductionRank: 1,
      },
    ])
  })

  it('accepts a kanji without JLPT level or parts', () => {
    expect(parseKanjiList([{ ...VALID, jlpt: null, parts: [] }])[0]).toMatchObject({
      jlpt: null,
      parts: [],
    })
  })

  it.each([null, {}, []])('rejects anything but a non-empty array (%j)', (data) => {
    expect(() => parseKanjiList(data)).toThrow('expected a non-empty array')
  })

  it.each([
    ['a non-object entry', 'x', 'expected an object'],
    ['a missing character', { ...VALID, character: undefined }, 'character'],
    ['an empty character', { ...VALID, character: '' }, 'character'],
    ['no meaning', { ...VALID, meanings: [] }, 'meanings'],
    ['a non-string meaning', { ...VALID, meanings: [1] }, 'meanings'],
    ['missing readings', { ...VALID, onReadings: undefined }, 'onReadings'],
    ['an empty reading', { ...VALID, kunReadings: [''] }, 'kunReadings'],
    ['a fractional stroke count', { ...VALID, strokeCount: 1.5 }, 'strokeCount'],
    ['an unknown JLPT level', { ...VALID, jlpt: 'N6' }, 'jlpt'],
    ['missing parts', { ...VALID, parts: undefined }, 'parts'],
    ['an empty part', { ...VALID, parts: [{ glyph: '', meaning: 'parole' }] }, 'parts'],
    ['a part without meaning', { ...VALID, parts: [{ glyph: '言' }] }, 'parts'],
    ['a bare character part', { ...VALID, parts: ['言'] }, 'parts'],
    ['a zero introduction rank', { ...VALID, introductionRank: 0 }, 'introductionRank'],
  ])('rejects %s and says where', (_, entry, field) => {
    const message = errorChain(() => parseKanjiList([VALID, entry]))

    expect(message).toContain('at index 1')
    expect(message).toContain(field)
  })
})

describe('parseWords', () => {
  const word = {
    rank: 25,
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
  const particleNote = {
    rank: 1,
    particle: 'の',
    role: 'Relie deux noms.',
    examples: [{ japanese: '私の本です。', french: 'C’est mon livre.' }],
  }
  const particle = {
    ...word,
    rank: 1,
    kanjiForm: null,
    reading: 'の',
    category: 'particule',
    remark: 'Particule',
    prerequisiteKanji: [],
    furigana: null,
    particleNote,
  }

  it('keeps every field of a word', () => {
    expect(parseWords([word, particle])).toEqual([word, particle])
  })

  it.each([null, {}, []])('rejects anything but a non-empty array (%j)', (data) => {
    expect(() => parseWords(data)).toThrow('expected a non-empty array')
  })

  it.each([
    ['a non-object entry', 'x', 'expected an object'],
    ['a missing rank', { ...word, rank: undefined }, 'rank: expected a positive integer'],
    ['an empty kanji form', { ...word, kanjiForm: '' }, 'kanjiForm: expected a non-empty string'],
    ['a missing reading', { ...word, reading: undefined }, 'reading: expected a non-empty string'],
    [
      'a missing category',
      { ...word, category: undefined },
      'category: expected a non-empty string',
    ],
    ['an empty example', { ...word, example: '' }, 'example: expected a non-empty string'],
    ['an empty remark', { ...word, remark: '' }, 'remark: expected a non-empty string'],
    ['a non-boolean kana flag', { ...word, kanaUsual: 'no' }, 'kanaUsual: expected a boolean'],
    [
      'a missing homograph flag',
      { ...word, homograph: undefined },
      'homograph: expected a boolean',
    ],
    ['a missing non-jōyō flag', { ...word, nonJoyo: undefined }, 'nonJoyo: expected a boolean'],
    [
      'missing prerequisite kanji',
      { ...word, prerequisiteKanji: undefined },
      'prerequisiteKanji: expected an array',
    ],
    ['empty furigana', { ...word, furigana: [] }, 'furigana: expected a non-empty array'],
    [
      'a non-object furigana segment',
      { ...word, furigana: ['言'] },
      'furigana: expected an object',
    ],
    [
      'an empty furigana reading',
      { ...word, furigana: [{ text: '言', reading: '' }] },
      'furigana.reading: expected a non-empty string',
    ],
    [
      'a missing particle note',
      { ...word, particleNote: undefined },
      'particleNote: expected an object',
    ],
    [
      'a particle note without example',
      { ...particle, particleNote: { ...particleNote, examples: [] } },
      'particleNote.examples: expected a non-empty array',
    ],
    [
      'an example without translation',
      { ...particle, particleNote: { ...particleNote, examples: [{ japanese: '例' }] } },
      'particleNote.examples.french: expected a non-empty string',
    ],
    [
      'an empty role',
      { ...particle, particleNote: { ...particleNote, role: '' } },
      'particleNote.role: expected a non-empty string',
    ],
  ])('rejects %s', (_case, entry, message) => {
    expect(errorChain(() => parseWords([entry]))).toBe(
      `Invalid word reference data at index 0 / ${message}`,
    )
  })
})

describe('loadKanji', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.resetModules()
  })

  // A fresh module each time: the loaded data is kept at module level.
  async function freshLoadKanji() {
    return (await import('../reference-data.ts')).loadKanji
  }

  it('fetches and validates once, then gives the same data', async () => {
    const fetch = vi.fn(async () => Response.json([VALID]))
    vi.stubGlobal('fetch', fetch)
    const loadKanji = await freshLoadKanji()

    const [first, second] = await Promise.all([loadKanji(), loadKanji()])

    expect(await loadKanji()).toBe(first)
    expect(second).toBe(first)
    expect(fetch).toHaveBeenCalledOnce()
  })

  it('tries again after a failed load', async () => {
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(new Response(null, { status: 503 }))
      .mockResolvedValueOnce(Response.json([VALID]))
    vi.stubGlobal('fetch', fetch)
    const loadKanji = await freshLoadKanji()

    await expect(loadKanji()).rejects.toThrow('HTTP 503')
    expect(await loadKanji()).toHaveLength(1)
    expect(fetch).toHaveBeenCalledTimes(2)
  })
})
