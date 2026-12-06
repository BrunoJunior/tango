import type { FuriganaSegment } from '../domain/reference/furigana.ts'
import {
  JLPT_LEVELS,
  type JlptLevel,
  type Kanji,
  type KanjiPart,
} from '../domain/reference/kanji.ts'
import type { ExampleSentence, ParticleNote, Word } from '../domain/reference/word.ts'
// Hashed names (D122): the service worker precaches them without a cache-busting second download.
import kanjiUrl from '../../generated/kanji.json?url'
import wordsUrl from '../../generated/words.json?url'

/** The kanji fields the quiz uses; only these are validated and kept. */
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

export const loadKanji = loadOnce(async () => parseKanjiList(await fetchReferenceData(kanjiUrl)))

export const loadWords = loadOnce(async () => parseWords(await fetchReferenceData(wordsUrl)))

/**
 * Loads and validates on the first call, then gives the same data: it only changes with a new
 * deploy (D122). A failed load is forgotten, so that the next call tries again.
 */
function loadOnce<T>(load: () => Promise<T>): () => Promise<T> {
  let loading: Promise<T> | null = null
  return () =>
    (loading ??= load().catch((error: unknown) => {
      loading = null
      throw error
    }))
}

async function fetchReferenceData(url: string): Promise<unknown> {
  const response = await fetch(url)
  if (!response.ok) throw new Error(`Cannot load reference data ${url}: HTTP ${response.status}`)
  return response.json()
}

/** Validates the kanji reference data: it crosses a boundary, so nothing is trusted. */
export function parseKanjiList(data: unknown): readonly QuizKanji[] {
  return parseList(data, 'kanji', parseKanji)
}

/** Validates the word reference data, like the kanji. */
export function parseWords(data: unknown): readonly Word[] {
  return parseList(data, 'word', parseWord)
}

function parseList<T>(data: unknown, name: string, parse: (entry: unknown) => T): readonly T[] {
  if (!Array.isArray(data) || data.length === 0) {
    throw new Error(`Invalid ${name} reference data: expected a non-empty array`)
  }
  return data.map((entry: unknown, index) => {
    try {
      return parse(entry)
    } catch (error) {
      throw new Error(`Invalid ${name} reference data at index ${index}`, { cause: error })
    }
  })
}

function parseWord(entry: unknown): Word {
  const fields = record(entry)
  return {
    rank: positiveInteger(fields.rank, 'rank'),
    kanjiForm: nullOr(fields.kanjiForm, 'kanjiForm', nonEmptyString),
    reading: nonEmptyString(fields.reading, 'reading'),
    category: nonEmptyString(fields.category, 'category'),
    translation: nonEmptyString(fields.translation, 'translation'),
    example: nonEmptyString(fields.example, 'example'),
    exampleTranslation: nonEmptyString(fields.exampleTranslation, 'exampleTranslation'),
    remark: nullOr(fields.remark, 'remark', nonEmptyString),
    kanaUsual: boolean(fields.kanaUsual, 'kanaUsual'),
    homograph: boolean(fields.homograph, 'homograph'),
    prerequisiteKanji: stringArray(fields.prerequisiteKanji, 'prerequisiteKanji', {
      nonEmpty: false,
    }),
    furigana: nullOr(fields.furigana, 'furigana', furiganaSegments),
    nonJoyo: boolean(fields.nonJoyo, 'nonJoyo'),
    particleNote: nullOr(fields.particleNote, 'particleNote', particleNote),
  }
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

function furiganaSegments(value: unknown, field: string): readonly FuriganaSegment[] {
  if (!Array.isArray(value) || value.length === 0)
    throw new Error(`${field}: expected a non-empty array`)
  return value.map((item: unknown) => {
    const segment = record(item, field)
    const text = nonEmptyString(segment.text, `${field}.text`)
    return segment.reading === undefined
      ? { text }
      : { text, reading: nonEmptyString(segment.reading, `${field}.reading`) }
  })
}

function parseKanji(entry: unknown): QuizKanji {
  const fields = record(entry)
  return {
    character: nonEmptyString(fields.character, 'character'),
    meanings: stringArray(fields.meanings, 'meanings', { nonEmpty: true }),
    onReadings: stringArray(fields.onReadings, 'onReadings', { nonEmpty: false }),
    kunReadings: stringArray(fields.kunReadings, 'kunReadings', { nonEmpty: false }),
    strokeCount: positiveInteger(fields.strokeCount, 'strokeCount'),
    jlpt: nullOr(fields.jlpt, 'jlpt', jlptLevel),
    parts: kanjiParts(fields.parts),
    introductionRank: positiveInteger(fields.introductionRank, 'introductionRank'),
  }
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

function boolean(value: unknown, field: string): boolean {
  if (typeof value !== 'boolean') throw new Error(`${field}: expected a boolean`)
  return value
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
