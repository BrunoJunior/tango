// The format of the generated reference files, written by the build and read by the app (D149):
// one array per field, as gzip packs a column of alike values better than keys repeated on every
// item; the kanji parts listed once and pointed to by index; nothing the app can derive: a rank is
// the position plus one, and the word flags and furigana are rebuilt by buildWords. No module here
// imports an asset, so the build script and the e2e tests read the files with it too.
import {
  JLPT_LEVELS,
  type JlptLevel,
  type Kanji,
  type KanjiPart,
} from '../domain/reference/kanji.ts'
import {
  buildWords,
  type ExampleSentence,
  type ParticleNote,
  type Word,
  type WordRow,
} from '../domain/reference/word.ts'

/** The kanji fields the quiz uses; only these are written and read. */
export type QuizKanji = Pick<
  Kanji,
  | 'character'
  | 'meanings'
  | 'onReadings'
  | 'kunReadings'
  | 'strokeCount'
  | 'jlpt'
  | 'parts'
  | 'introductionRank'
>

/** One array per field: the item of index i has the value of index i in each. */
type Columns<T> = { readonly [Field in keyof T]: readonly T[Field][] }

type KanjiColumns = Columns<
  Omit<QuizKanji, 'parts' | 'introductionRank'> & {
    /** Indexes in `KanjiFile.parts`. */
    readonly partIndexes: readonly number[]
  }
>

export interface KanjiFile {
  /** Each distinct part once. */
  readonly parts: readonly KanjiPart[]
  /** In learning order: the introduction rank is the position plus one. */
  readonly kanji: KanjiColumns
}

type WordColumns = Columns<Omit<WordRow, 'rank'>>

export interface WordsFile {
  /** The rows of the word CSV, in rank order: the rank is the position plus one. */
  readonly rows: WordColumns
  readonly particleNotes: readonly ParticleNote[]
}

const KANJI_FIELDS: readonly (keyof KanjiColumns)[] = [
  'character',
  'meanings',
  'onReadings',
  'kunReadings',
  'strokeCount',
  'jlpt',
  'partIndexes',
]

const WORD_FIELDS: readonly (keyof WordColumns)[] = [
  'kanjiForm',
  'reading',
  'category',
  'translation',
  'example',
  'exampleTranslation',
  'remark',
]

/** The kanji file of the build; the kanji come in learning order, as orderIntroduction gives them. */
export function toKanjiFile(kanji: readonly Kanji[]): KanjiFile {
  checkRanks(kanji.map((entry) => entry.introductionRank))
  const allParts = kanji.flatMap((entry) => entry.parts)
  const parts = [...new Map(allParts.map((part) => [partKey(part), part])).values()]
  const partIndexes = new Map(parts.map((part, index) => [partKey(part), index]))
  return {
    parts,
    kanji: {
      character: kanji.map((entry) => entry.character),
      meanings: kanji.map((entry) => entry.meanings),
      onReadings: kanji.map((entry) => entry.onReadings),
      kunReadings: kanji.map((entry) => entry.kunReadings),
      strokeCount: kanji.map((entry) => entry.strokeCount),
      jlpt: kanji.map((entry) => entry.jlpt),
      partIndexes: kanji.map((entry) =>
        entry.parts.map((part) => partIndexes.get(partKey(part)) as number),
      ),
    },
  }
}

/** The words file of the build: the CSV rows and the particle notes buildWords was given. */
export function toWordsFile(words: readonly Word[]): WordsFile {
  checkRanks(words.map((word) => word.rank))
  return {
    rows: {
      kanjiForm: words.map((word) => word.kanjiForm),
      reading: words.map((word) => word.reading),
      category: words.map((word) => word.category),
      translation: words.map((word) => word.translation),
      example: words.map((word) => word.example),
      exampleTranslation: words.map((word) => word.exampleTranslation),
      remark: words.map((word) => word.remark),
    },
    particleNotes: words.flatMap((word) => word.particleNote ?? []),
  }
}

function partKey(part: KanjiPart): string {
  return JSON.stringify([part.glyph, part.meaning])
}

// A rank is written as a position: a gap or a different order would shift every rank after it.
function checkRanks(ranks: readonly number[]): void {
  const wrong = ranks.findIndex((rank, index) => rank !== index + 1)
  if (wrong !== -1) {
    throw new Error(`expected rank ${wrong + 1} at position ${wrong + 1}, got ${ranks[wrong]}`)
  }
}

/** Validates the kanji file: it crosses a boundary, so nothing is trusted. */
export function parseKanjiList(data: unknown): readonly QuizKanji[] {
  return parseFile(data, 'kanji', (file) => {
    const parts = kanjiParts(file.parts)
    return parseList(itemsOf(file.kanji, 'kanji', KANJI_FIELDS), (fields, index) => ({
      character: nonEmptyString(fields.character, 'character'),
      meanings: stringArray(fields.meanings, 'meanings', { nonEmpty: true }),
      onReadings: stringArray(fields.onReadings, 'onReadings', { nonEmpty: false }),
      kunReadings: stringArray(fields.kunReadings, 'kunReadings', { nonEmpty: false }),
      strokeCount: positiveInteger(fields.strokeCount, 'strokeCount'),
      jlpt: nullOr(fields.jlpt, 'jlpt', jlptLevel),
      parts: partsAt(fields.partIndexes, parts),
      introductionRank: index + 1,
    }))
  })
}

/**
 * Validates the words file, like the kanji, then builds the words as the build does: `joyo` is the
 * set of the jōyō kanji, the characters of the kanji file.
 */
export function parseWords(data: unknown, joyo: ReadonlySet<string>): readonly Word[] {
  return parseFile(data, 'word', (file) => {
    if (!Array.isArray(file.particleNotes)) throw new Error('particleNotes: expected an array')
    const notes = file.particleNotes.map((note: unknown) => particleNote(note, 'particleNotes'))
    const rows = parseList(itemsOf(file.rows, 'rows', WORD_FIELDS), (fields, index): WordRow => ({
      rank: index + 1,
      kanjiForm: nullOr(fields.kanjiForm, 'kanjiForm', nonEmptyString),
      reading: nonEmptyString(fields.reading, 'reading'),
      category: nonEmptyString(fields.category, 'category'),
      translation: nonEmptyString(fields.translation, 'translation'),
      example: nonEmptyString(fields.example, 'example'),
      exampleTranslation: nonEmptyString(fields.exampleTranslation, 'exampleTranslation'),
      remark: nullOr(fields.remark, 'remark', nonEmptyString),
    }))
    return buildWords(rows, joyo, notes)
  })
}

function parseFile<T>(data: unknown, name: string, parse: (file: Record<string, unknown>) => T): T {
  try {
    return parse(record(data))
  } catch (error) {
    throw new Error(`Invalid ${name} reference data`, { cause: error })
  }
}

/** One record per item from one array per field: the arrays must be non-empty, of one length. */
function itemsOf(
  value: unknown,
  field: string,
  names: readonly string[],
): Record<string, unknown>[] {
  const columns = record(value, field)
  const arrays = names.map((name) => {
    const column = columns[name]
    if (!Array.isArray(column)) throw new Error(`${field}.${name}: expected an array`)
    return column as unknown[]
  })
  const length = arrays[0]?.length ?? 0
  if (length === 0 || arrays.some((array) => array.length !== length)) {
    throw new Error(`${field}: expected non-empty arrays of the same length`)
  }
  return Array.from({ length }, (_, index) =>
    Object.fromEntries(names.map((name, column) => [name, arrays[column]?.[index]])),
  )
}

function parseList<T>(
  items: readonly Record<string, unknown>[],
  parse: (fields: Record<string, unknown>, index: number) => T,
): T[] {
  return items.map((fields, index) => {
    try {
      return parse(fields, index)
    } catch (error) {
      throw new Error(`at index ${index}`, { cause: error })
    }
  })
}

function kanjiParts(value: unknown): readonly KanjiPart[] {
  if (!Array.isArray(value)) throw new Error('parts: expected an array')
  return value.map((item: unknown) => {
    const part = record(item, 'parts')
    return {
      glyph: nonEmptyString(part.glyph, 'parts.glyph'),
      meaning: nonEmptyString(part.meaning, 'parts.meaning'),
    }
  })
}

function partsAt(value: unknown, parts: readonly KanjiPart[]): readonly KanjiPart[] {
  if (!Array.isArray(value)) throw new Error('partIndexes: expected an array')
  return value.map((index: unknown) => {
    const part = Number.isInteger(index) ? parts[index as number] : undefined
    if (part === undefined) throw new Error('partIndexes: expected indexes in parts')
    return part
  })
}

function particleNote(value: unknown, field: string): ParticleNote {
  const note = record(value, field)
  if (!Array.isArray(note.examples) || note.examples.length === 0) {
    throw new Error(`${field}.examples: expected a non-empty array`)
  }
  return {
    rank: positiveInteger(note.rank, `${field}.rank`),
    particle: nonEmptyString(note.particle, `${field}.particle`),
    role: nonEmptyString(note.role, `${field}.role`),
    examples: note.examples.map((item: unknown): ExampleSentence => {
      const example = record(item, `${field}.examples`)
      return {
        japanese: nonEmptyString(example.japanese, `${field}.examples.japanese`),
        french: nonEmptyString(example.french, `${field}.examples.french`),
      }
    }),
  }
}

function jlptLevel(value: unknown, field: string): JlptLevel {
  const level = JLPT_LEVELS.find((candidate) => candidate === value)
  if (level === undefined) throw new Error(`${field}: expected ${JLPT_LEVELS.join(', ')} or null`)
  return level
}

function record(value: unknown, field?: string): Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new Error(`${field === undefined ? '' : `${field}: `}expected an object`)
  }
  return value as Record<string, unknown>
}

function nullOr<T>(
  value: unknown,
  field: string,
  parse: (value: unknown, field: string) => T,
): T | null {
  return value === null ? null : parse(value, field)
}

function nonEmptyString(value: unknown, field: string): string {
  if (typeof value !== 'string' || value === '')
    throw new Error(`${field}: expected a non-empty string`)
  return value
}

function stringArray(
  value: unknown,
  field: string,
  { nonEmpty }: { nonEmpty: boolean },
): readonly string[] {
  if (!Array.isArray(value) || (nonEmpty && value.length === 0)) {
    throw new Error(`${field}: expected ${nonEmpty ? 'a non-empty' : 'an'} array`)
  }
  return value.map((item: unknown) => nonEmptyString(item, field))
}

function positiveInteger(value: unknown, field: string): number {
  if (!Number.isInteger(value) || (value as number) < 1) {
    throw new Error(`${field}: expected a positive integer`)
  }
  return value as number
}
