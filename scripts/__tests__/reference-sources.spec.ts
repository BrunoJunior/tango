// The app's reference-data module imports the generated files as Vite asset URLs (`?url`).
/// <reference types="vite/client" />
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import {
  japaneseChoices,
  kanjiChoices,
  readingChoices,
  wordChoices,
} from '../../src/domain/session/multiple-choice.ts'
import { orderIntroduction } from '../../src/domain/reference/kanji.ts'
import { buildWords, hasReadingFacet } from '../../src/domain/reference/word.ts'
import { parseKanjiList, parseWords } from '../../src/infrastructure/reference-data.ts'
import {
  addFrenchMeanings,
  addPartMeanings,
  parseFrenchMeanings,
  parseKanjiJsonl,
  parseParticleNotes,
  parseRadicals,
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
        onReadings: ['ジン'],
        kunReadings: ['ひと'],
        strokeCount: 2,
        jlpt: 'N5',
        frequencyRank: 5,
        parts: ['人'],
      },
    ])
  })

  it('leaves out English meanings and fills absent fields', () => {
    const [kanji] = parseKanjiJsonl(
      jsonl({ t: 'k', c: '人', strokes: 2, mean: { en: ['person'] } }),
    )
    expect(kanji).toMatchObject({
      meanings: [],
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
    ['a missing mean', jsonl({ ...KANJI, mean: undefined }), 'mean must be an object'],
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
  const untranslated = parseKanjiJsonl(
    jsonl({ t: 'k', c: '大', strokes: 3, mean: { en: ['big'] } }, { ...KANJI, c: '人' }).replace(
      '"count":1',
      '"count":2',
    ),
  )

  it('gives French meanings to the kanji without any', () => {
    const [big, person] = addFrenchMeanings(untranslated, new Map([['大', ['grand']]]))
    expect(big).toMatchObject({ character: '大', meanings: ['grand'] })
    expect(person).toMatchObject({ meanings: ['personne'] })
  })

  it.each([
    ['a kanji left without French meaning', new Map(), 'no French meaning for 1 kanji: 大'],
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
    expect(() => addFrenchMeanings(untranslated, frenchMeanings)).toThrow(message)
  })
})

describe('parseRadicals', () => {
  it('reads the meaning of each part, shown as itself unless a real form is given', () => {
    expect(
      parseRadicals('{"人":{"meaning":"homme"},"化":{"meaning":"homme","glyph":"亻"}}'),
    ).toEqual(
      new Map([
        ['人', { glyph: '人', meaning: 'homme' }],
        ['化', { glyph: '亻', meaning: 'homme' }],
      ]),
    )
  })

  it.each([
    ['invalid JSON', '{', 'JSON'],
    ['a non-object', '[]', 'the radicals must be an object'],
    ['a multi-character key', '{"人人":{"meaning":"homme"}}', 'must be a single character'],
    ['a non-object entry', '{"人":"homme"}', '人: expected an object'],
    ['no meaning', '{"人":{}}', '人: meaning must be a non-empty string'],
    ['a meaning with spaces', '{"人":{"meaning":" homme"}}', '人: meaning must be a non-empty'],
    [
      'a multi-character glyph',
      '{"人":{"meaning":"homme","glyph":"亻亻"}}',
      'must be a single character',
    ],
    ['an unknown field', '{"人":{"meaning":"homme","sens":"x"}}', '人: unknown field "sens"'],
  ])('rejects %s', (_, text, message) => {
    expect(() => parseRadicals(text)).toThrow(message)
  })
})

describe('addPartMeanings', () => {
  const entries = parseKanjiJsonl(jsonl({ ...KANJI, parts: ['化', '人'] }))
  const radicals = new Map([
    ['化', { glyph: '亻', meaning: 'homme' }],
    ['人', { glyph: '人', meaning: 'homme' }],
  ])

  it('turns the parts into glyphs with their meaning', () => {
    expect(addPartMeanings(entries, radicals)[0]?.parts).toEqual([
      { glyph: '亻', meaning: 'homme' },
      { glyph: '人', meaning: 'homme' },
    ])
  })

  it.each([
    [
      'a part without meaning',
      new Map([['人', { glyph: '人', meaning: 'homme' }]]),
      'no meaning for the part 化',
    ],
    [
      'a source entry no kanji uses',
      new Map([...radicals, ['口', { glyph: '口', meaning: 'bouche' }]]),
      'unused radicals 口',
    ],
  ])('rejects %s', (_, map, message) => {
    expect(() => addPartMeanings(entries, map)).toThrow(message)
  })
})

describe('parseParticleNotes', () => {
  const note = {
    rank: 1,
    particle: 'の',
    role: 'Relie deux noms.',
    examples: [
      { japanese: '私の本です。', french: 'C’est mon livre.' },
      { japanese: '母の傘です。', french: 'C’est le parapluie de ma mère.' },
    ],
  }
  const text = (...notes: unknown[]) => JSON.stringify(notes)

  it('reads each note with its examples', () => {
    expect(parseParticleNotes(text(note))).toEqual([note])
  })

  it('accepts 3 examples', () => {
    const examples = [
      ...note.examples,
      { japanese: '日本の車です。', french: 'Voiture japonaise.' },
    ]
    expect(parseParticleNotes(text({ ...note, examples }))[0]?.examples).toHaveLength(3)
  })

  it.each([
    ['invalid JSON', '[', 'JSON'],
    ['a non-array', '{}', 'the notes must be an array'],
    ['a non-object note', text('の'), 'note 1: expected an object'],
    ['an unknown field', text({ ...note, exemples: [] }), 'note 1: unknown field "exemples"'],
    ['a missing rank', text({ ...note, rank: undefined }), 'note 1: rank must be a positive'],
    ['a fractional rank', text({ ...note, rank: 1.5 }), 'note 1: rank must be a positive'],
    ['an empty particle', text({ ...note, particle: '' }), 'note 1: particle must be'],
    ['a role with spaces', text({ ...note, role: ' Relie. ' }), 'note 1: role must be'],
    [
      'one example',
      text({ ...note, examples: [note.examples[0]] }),
      'note 1: expected 2 or 3 examples',
    ],
    [
      '4 examples',
      text({ ...note, examples: [...note.examples, ...note.examples] }),
      'note 1: expected 2 or 3 examples',
    ],
    [
      'an example without translation',
      text({ ...note, examples: [note.examples[0], { japanese: '例' }] }),
      'note 1: example 2: french must be',
    ],
    [
      'an example with an unknown field',
      text({ ...note, examples: [note.examples[0], { ...note.examples[1], fr: 'x' }] }),
      'note 1: example 2: unknown field "fr"',
    ],
  ])('rejects %s', (_, source, message) => {
    expect(() => parseParticleNotes(source)).toThrow(message)
  })
})

describe('the real sources', () => {
  const read = (file: string) => readFileSync(new URL(`../../${file}`, import.meta.url), 'utf8')

  const translations = read('kanji-meanings-fr.json')
  const frenchMeanings = parseFrenchMeanings(translations)
  const kanji = addFrenchMeanings(parseKanjiJsonl(read('joyo-kanji.jsonl')), frenchMeanings)
  const radicals = read('radicals-fr.json')
  const kanjiWithParts = addPartMeanings(kanji, parseRadicals(radicals))
  const joyo = new Set(kanji.map((entry) => entry.character))
  const words = buildWords(
    parseWordsCsv(read('japonais_2000_mots_frequents.csv')),
    joyo,
    parseParticleNotes(read('particle-notes.json')),
  )

  // buildWords checks that each particle has a note: this pins down what a particle is (D71).
  it('have 40 particles, all with a note', () => {
    expect(words.filter((word) => word.particleNote !== null)).toHaveLength(40)
  })

  // An ordinary space typed when editing a note would let « ? ! : ; » wrap alone (D72).
  it('use non-breaking spaces in the French of the particle notes', () => {
    const french = words.flatMap(({ particleNote }) =>
      particleNote === null
        ? []
        : [particleNote.role, ...particleNote.examples.map((example) => example.french)],
    )
    expect(french.filter((text) => / [?!:;»]|« /u.test(text))).toEqual([])
  })

  it('translate each kanji once: JSON.parse silently keeps the last duplicate key', () => {
    expect(translations.match(/^ {2}"/gmu)).toHaveLength(frenchMeanings.size)
  })

  it('give a meaning to every part, each radical once and used', () => {
    expect(kanjiWithParts.every((entry) => entry.parts.every((part) => part.meaning !== ''))).toBe(
      true,
    )
    expect(radicals.match(/^ {2}"/gmu)).toHaveLength(parseRadicals(radicals).size)
  })

  it('give French meanings to every kanji', () => {
    expect(kanji.filter((entry) => entry.meanings.length === 0)).toEqual([])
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

  // Contract between the build and the app (D135): what generate-reference-data writes is what
  // the app parses. A field added on one side only fails here, not on a deployed phone.
  it('are parsed back by the app, field for field', () => {
    const builtKanji = orderIntroduction(kanjiWithParts, words)
    const roundTrip = (data: unknown): unknown => JSON.parse(JSON.stringify(data))

    // toEqual ignores undefined fields: frequencyRank is the only one the app leaves out.
    expect(parseKanjiList(roundTrip(builtKanji))).toEqual(
      builtKanji.map((entry) => ({ ...entry, frequencyRank: undefined })),
    )
    expect(parseWords(roundTrip(words))).toEqual(words)
  })

  // A data change leaving an item without 3 wrong choices fails here, not in a session (D66).
  it('give every kanji and every word, both ways, 4 distinct choices', () => {
    for (const entry of kanjiWithParts) {
      expect(new Set(kanjiChoices(entry, kanjiWithParts, Math.random).choices).size).toBe(4)
    }
    for (const word of words) {
      expect(new Set(wordChoices(word, words, Math.random).choices).size).toBe(4)
      expect(new Set(japaneseChoices(word, words, Math.random).choices).size).toBe(4)
    }
    for (const word of words.filter(hasReadingFacet)) {
      expect(new Set(readingChoices(word, words, Math.random).choices).size).toBe(4)
    }
    // Draws choices for every item of the real data: past Vitest's 5 s default as the data grows.
  }, 30_000)

  // The reading question of a homograph shows its translation (D117): an affix in rōmaji, such
  // as « hito- » or « -sho », would give the reading away. Hyphenated French words are not affixes.
  it('never gives the reading of a homograph away in its translation', () => {
    const romajiAffix = /(?:^|[\s(])-[a-z]+|[a-z]+-(?:$|[\s),])/iu
    const leaking = words
      .filter((word) => word.homograph && hasReadingFacet(word))
      .filter((word) => romajiAffix.test(word.translation))
      .map((word) => `${word.rank} ${word.translation}`)

    expect(leaking).toEqual([])
  })
})
